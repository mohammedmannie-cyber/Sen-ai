'use strict';

function dataUrlPart(value) {
  const match = /^data:([^;]+);base64,([A-Za-z0-9+/=]+)$/.exec(value || '');
  if (!match) throw new Error('Attachment data is invalid.');
  return { inlineData: { mimeType: match[1], data: match[2] } };
}

function toGeminiParts(content) {
  if (typeof content === 'string') return [{ text: content }];
  if (!Array.isArray(content)) throw new Error('Unsupported message content.');
  return content.map(part => {
    if (part.type === 'input_text') return { text: part.text || '' };
    if (part.type === 'input_image') return dataUrlPart(part.image_url);
    if (part.type === 'input_file') return dataUrlPart(part.file_data);
    throw new Error('Unsupported attachment content type.');
  });
}

function toGeminiContents(messages) {
  return messages.map(message => ({
    role: message.role === 'assistant' ? 'model' : 'user',
    parts: toGeminiParts(message.content)
  }));
}

function extractText(candidate) {
  return (candidate?.content?.parts || [])
    .filter(part => typeof part.text === 'string')
    .map(part => part.text)
    .join('');
}

async function runGeminiChat({ apiKey, model, systemPrompt, messages, developerTools, fetchImpl = fetch }) {
  const endpoint = 'https://generativelanguage.googleapis.com/v1beta/models/' +
    encodeURIComponent(model || 'gemini-2.5-flash') + ':generateContent';
  const contents = toGeminiContents(messages);
  const functionDeclarations = developerTools.tools.map(tool => ({
    name: tool.name,
    description: tool.description,
    parametersJsonSchema: tool.parameters
  }));
  let toolCallsUsed = 0;

  for (let round = 0; round < 5; round++) {
    const response = await fetchImpl(endpoint, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', 'x-goog-api-key': apiKey },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: systemPrompt }] },
        contents,
        tools: [{ functionDeclarations }],
        toolConfig: { functionCallingConfig: { mode: 'AUTO' } },
        generationConfig: {
          responseMimeType: 'application/json',
          responseSchema: {
            type: 'OBJECT',
            properties: { reply: { type: 'STRING' }, html: { type: 'STRING' } },
            required: ['reply', 'html'],
            propertyOrdering: ['reply', 'html']
          },
          maxOutputTokens: 12000
        }
      })
    });
    const data = await response.json().catch(() => ({}));
    if (!response.ok) {
      const detail = data.error?.message || 'Unknown Gemini provider error';
      const error = new Error(detail);
      error.status = response.status;
      throw error;
    }

    const candidate = data.candidates?.[0];
    const parts = candidate?.content?.parts || [];
    const calls = parts.filter(part => part.functionCall?.name);
    if (calls.length) {
      if (round === 4 || toolCallsUsed + calls.length > 8) {
        throw new Error('SEN AI reached its developer-tool execution limit. Please split the task into smaller steps.');
      }
      contents.push({ role: 'model', parts });
      const functionResponses = [];
      for (const part of calls) {
        toolCallsUsed++;
        const call = part.functionCall;
        let result;
        try {
          result = developerTools.runDeveloperTool(call.name, call.args || {});
          if (typeof result !== 'string') result = JSON.stringify(result);
          if (result.length > 12000) result = result.slice(0, 12000) + '\n[Output truncated by SEN AI safety limit.]';
        } catch (toolError) {
          result = JSON.stringify({ error: toolError.message || 'The utility could not process that input.' });
        }
        functionResponses.push({ functionResponse: { name: call.name, response: { result } } });
      }
      contents.push({ role: 'user', parts: functionResponses });
      continue;
    }

    const outputText = extractText(candidate);
    let result;
    try { result = JSON.parse(outputText || '{}'); }
    catch (_) { throw new Error('SEN AI received an incomplete response. Please try again.'); }
    if (typeof result.reply !== 'string' || typeof result.html !== 'string') {
      throw new Error('SEN AI returned an invalid website draft. Please try again.');
    }
    if (result.html.length > 100000) throw new Error('The generated website is too large. Ask SEN AI for a smaller version.');
    return result;
  }
  throw new Error('SEN AI could not complete this request. Please try again.');
}

module.exports = { runGeminiChat, toGeminiContents, toGeminiParts };

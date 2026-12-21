"""A tiny deterministic UTF-8 byte tokenizer for the first research prototype.

Token IDs 0..255 represent raw bytes. 256 is BOS and 257 is EOS.
This is deliberately simple; a production multilingual model will need
a more efficient tokenizer and a documented vocabulary.
"""

BOS_ID = 256
EOS_ID = 257
VOCAB_SIZE = 258


def encode(text: str, add_bos: bool = True, add_eos: bool = False) -> list[int]:
    token_ids = list(text.encode("utf-8"))
    if add_bos:
        token_ids.insert(0, BOS_ID)
    if add_eos:
        token_ids.append(EOS_ID)
    return token_ids


def decode(token_ids: list[int]) -> str:
    raw = bytes(token_id for token_id in token_ids if 0 <= token_id <= 255)
    return raw.decode("utf-8", errors="replace")

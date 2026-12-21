# SEN AI Foundation Model — Research Prototype

This directory is the beginning of SEN AI's own foundation-model research. It is separate from the production website-builder dashboard.

## What this is

A small decoder-only Transformer language model implemented in PyTorch. It starts with randomly initialized weights and learns only from the text corpus supplied to the training script. It does not call OpenAI or another hosted model.

This is a genuine from-scratch training experiment, **not yet a capable assistant**. A tiny model trained on a small corpus will produce weak, often incoherent text. Building a useful model requires a carefully licensed and curated large dataset, substantial GPU compute, repeated evaluation, safety work, and ongoing engineering.

## First milestone

1. Build and inspect the model architecture.
2. Prepare a lawful, high-quality training corpus.
3. Train a small model to verify the complete training pipeline.
4. Evaluate it on held-out text and basic language tasks.
5. Improve data, tokenizer, model size, and training only when measurements justify it.

## Requirements

- Python 3.10+
- PyTorch 2.x
- A CUDA-capable GPU is strongly recommended for training beyond tiny experiments.

Install:

```bash
python -m venv .venv
source .venv/bin/activate  # Windows: .venv\\Scripts\\activate
pip install -r requirements.txt
```

## Prepare data

Create `foundation/data/train.txt` and `foundation/data/validation.txt` as UTF-8 plain-text files. Only use text you own, have permission to use, or that is clearly licensed for this purpose. Do not put private customer conversations or personal data into the corpus.

The initial byte-level tokenizer has a fixed vocabulary and does not need a separate tokenizer-training step.

## Train a tiny experiment

From the repository root:

```bash
python -m foundation.train --data foundation/data/train.txt --steps 1000
```

The defaults are intentionally small for pipeline testing. Training longer or increasing model size without a suitable dataset and GPU will not magically create a useful assistant.

## Generate a sample

```bash
python -m foundation.generate --checkpoint foundation/checkpoints/sen_ai.pt --prompt "SEN AI helps a business"
```

## Important architecture boundary

The research model is not connected to the public SEN AI app. We will not expose an untrained checkpoint to customers. The app's chat backend will only use a model after it passes quality, security, latency, and cost evaluations.

The first prototype uses byte-level tokens to keep the training pipeline understandable and independent. A production-grade multilingual tokenizer, data governance, evaluation suite, distributed training, and inference serving are later milestones.

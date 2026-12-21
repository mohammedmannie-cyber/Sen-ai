"""Generate text with a locally trained SEN AI research checkpoint."""

import argparse
from pathlib import Path

import torch

from foundation.model import ModelConfig, SENAITransformer
from foundation.tokenizer import BOS_ID, encode, decode


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--checkpoint", type=Path, required=True)
    parser.add_argument("--prompt", type=str, default="")
    parser.add_argument("--tokens", type=int, default=120)
    parser.add_argument("--temperature", type=float, default=0.8)
    args = parser.parse_args()

    if not args.checkpoint.exists():
        raise FileNotFoundError(f"Checkpoint not found: {args.checkpoint}")

    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    checkpoint = torch.load(args.checkpoint, map_location=device, weights_only=True)
    config = ModelConfig(**checkpoint["model_config"])
    model = SENAITransformer(config).to(device)
    model.load_state_dict(checkpoint["model_state_dict"])
    model.eval()

    prompt_ids = encode(args.prompt, add_bos=not args.prompt)
    if not prompt_ids:
        prompt_ids = [BOS_ID]
    input_ids = torch.tensor([prompt_ids], dtype=torch.long, device=device)
    output = model.generate(
        input_ids,
        max_new_tokens=args.tokens,
        temperature=args.temperature,
    )
    print(decode(output[0].tolist()))


if __name__ == "__main__":
    main()

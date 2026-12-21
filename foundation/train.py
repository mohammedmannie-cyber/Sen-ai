"""Train the first SEN AI Transformer from random initialization."""

import argparse
from pathlib import Path

import torch

from foundation.model import ModelConfig, SENAITransformer
from foundation.tokenizer import encode


def load_tokens(path: Path) -> torch.Tensor:
    if not path.exists():
        raise FileNotFoundError(
            f"Training text not found: {path}. Create a UTF-8 text corpus first; "
            "only use data you own or are licensed to use."
        )
    text = path.read_text(encoding="utf-8")
    if not text.strip():
        raise ValueError(f"Training file is empty: {path}")
    return torch.tensor(encode(text, add_bos=True, add_eos=True), dtype=torch.long)


def get_batch(data: torch.Tensor, batch_size: int, block_size: int, device: torch.device):
    if data.numel() <= block_size + 1:
        raise ValueError(
            f"Corpus has {data.numel()} tokens; need more than {block_size + 1} "
            "tokens for this block size. Add data or reduce --block-size."
        )
    starts = torch.randint(0, data.numel() - block_size - 1, (batch_size,))
    x = torch.stack([data[i : i + block_size] for i in starts])
    y = torch.stack([data[i + 1 : i + block_size + 1] for i in starts])
    return x.to(device), y.to(device)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument("--data", type=Path, required=True, help="UTF-8 training corpus")
    parser.add_argument("--steps", type=int, default=1000)
    parser.add_argument("--batch-size", type=int, default=16)
    parser.add_argument("--block-size", type=int, default=256)
    parser.add_argument("--learning-rate", type=float, default=3e-4)
    parser.add_argument("--d-model", type=int, default=128)
    parser.add_argument("--layers", type=int, default=4)
    parser.add_argument("--heads", type=int, default=4)
    parser.add_argument("--dropout", type=float, default=0.1)
    parser.add_argument("--save", type=Path, default=Path("foundation/checkpoints/sen_ai.pt"))
    args = parser.parse_args()

    if args.steps < 1 or args.batch_size < 1:
        parser.error("--steps and --batch-size must be positive")

    torch.manual_seed(42)
    device = torch.device("cuda" if torch.cuda.is_available() else "cpu")
    data = load_tokens(args.data)
    config = ModelConfig(
        block_size=args.block_size,
        d_model=args.d_model,
        n_heads=args.heads,
        n_layers=args.layers,
        dropout=args.dropout,
    )
    model = SENAITransformer(config).to(device)
    optimizer = torch.optim.AdamW(model.parameters(), lr=args.learning_rate)

    parameter_count = sum(parameter.numel() for parameter in model.parameters())
    print(f"Device: {device}")
    print(f"Parameters: {parameter_count:,}")
    print(f"Training tokens: {data.numel():,}")
    print("Training from randomly initialized weights; this is not a pretrained model.")

    model.train()
    for step in range(1, args.steps + 1):
        inputs, targets = get_batch(data, args.batch_size, config.block_size, device)
        _, loss = model(inputs, targets)
        optimizer.zero_grad(set_to_none=True)
        loss.backward()
        torch.nn.utils.clip_grad_norm_(model.parameters(), 1.0)
        optimizer.step()

        if step == 1 or step % 100 == 0 or step == args.steps:
            print(f"step {step:>6}/{args.steps} | training loss {loss.item():.4f}")

    args.save.parent.mkdir(parents=True, exist_ok=True)
    torch.save(
        {"model_config": config.to_dict(), "model_state_dict": model.state_dict()},
        args.save,
    )
    print(f"Saved research checkpoint: {args.save}")
    print("Next: evaluate on held-out data before making any quality claims.")


if __name__ == "__main__":
    main()

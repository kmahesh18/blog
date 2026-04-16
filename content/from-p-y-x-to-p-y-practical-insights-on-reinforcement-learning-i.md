---
title: "From $P(y|x)$ to $P(y)$: Practical Insights on Reinforcement Learning in Pre-train Space"
author: "Mahesh Kumar"
date: "2026-04-16"
tags: ["research", "ai", "ml", "reinforcement-learning", "llm"]
excerpt: "Exploring the practical limits and opportunities of reinforcement learning with verifiable rewards (RLVR) in large language models, based on recent research."
cover: "https://picsum.photos/seed/research-reinforcement-learning-llm-from-investigating/1600/900"
linksCover: "https://picsum.photos/seed/research-reinforcement-learning-llm-from-investigating/1600/900"
externalLinks:
  - label: "From $P(y|x)$ to $P(y)$: Investigating Reinforcement Learning in Pre-train Space"
    url: "http://arxiv.org/abs/2604.14142v1"
    icon: "book"
draft: false
---

Why this matters right now: As large language models (LLMs) become central to AI applications, improving their reasoning and output quality is critical. Reinforcement learning with verifiable rewards (RLVR) has emerged as a promising technique to refine models by optimizing the conditional distribution \(P(y|x)\) — that is, the probability of an output \(y\) given an input \(x\). However, recent research shows that this approach hits fundamental limits tied to the base model's underlying distribution \(P(y)\), which represents the model's general knowledge before conditioning on input.

### Context

The paper "From \(P(y|x)\) to \(P(y)\): Investigating Reinforcement Learning in Pre-train Space" (arXiv 2604.14142v1) digs into how RLVR interacts with a model's pre-trained knowledge. RLVR methods like RLHF (Reinforcement Learning with Human Feedback) optimize the model's behavior by adjusting \(P(y|x)\) to maximize reward signals, often improving task-specific performance. But this optimization is inherently constrained by the base model's prior distribution \(P(y)\), which captures the model's overall language understanding and generative tendencies.

In practice, this means that no matter how much you tune \(P(y|x)\) via RL, the model can't generate outputs that are too far from what its pre-training has already encoded in \(P(y)\). The paper formalizes this intuition and explores the tradeoffs involved.

### Core technical explanation

The key insight is to view the LLM's output generation as a two-step process:

1. The base model defines a prior distribution \(P(y)\) over possible outputs.
2. Conditioning on input \(x\) refines this to \(P(y|x)\).

RLVR adjusts \(P(y|x)\) to maximize expected rewards, but since \(P(y|x)\) is derived from \(P(y)\), the latter bounds the achievable improvements.

This relationship can be expressed as:

\[
P(y|x) = \frac{P(x|y)P(y)}{P(x)}
\]

While RLVR can manipulate \(P(y|x)\) through reward signals, it cannot fundamentally change \(P(y)\) without retraining the base model itself.

**Tradeoffs:**
- RLVR is efficient for fine-tuning behavior on specific tasks or preferences.
- However, it cannot create entirely new capabilities beyond what \(P(y)\) supports.
- To extend capabilities, one must revisit the base model pre-training or incorporate new data.

Here's a simplified PyTorch-style pseudocode snippet illustrating how RLVR might update a policy model, but note this only adjusts \(P(y|x)\), not \(P(y)\):

```python
import torch
from torch.optim import Adam

# Assume base_model outputs logits representing P(y|x)
# policy_model is a copy fine-tuned with RL

optimizer = Adam(policy_model.parameters(), lr=1e-5)

for input_batch, reward_batch in data_loader:
    logits = policy_model(input_batch)  # logits for P(y|x)
    dist = torch.distributions.Categorical(logits=logits)
    samples = dist.sample()
    log_probs = dist.log_prob(samples)

    # Reward is a scalar signal for each sample
    loss = -(log_probs * reward_batch).mean()  # Maximize expected reward

    optimizer.zero_grad()
    loss.backward()
    optimizer.step()
```

This code optimizes the conditional output distribution but relies on the base model's learned knowledge. If the base model has never seen certain concepts, RLVR won't invent them.

### Practical actions for developers

1. **Use RLVR for task-specific refinement, not capability creation.** If your base LLM lacks knowledge or reasoning ability, RLVR won't fix that alone.

2. **Evaluate base model coverage before RLVR.** Analyze whether your base model's \(P(y)\) includes the domain knowledge or reasoning skills you need.

3. **Consider retraining or extending the base model if necessary.** Incorporate domain-specific data or updated corpora to shift \(P(y)\).

4. **Combine RLVR with prompt engineering and retrieval augmentation.** These can help guide \(P(y|x)\) without needing to change \(P(y)\).

5. **Monitor for overfitting or reward hacking.** Since RLVR optimizes conditional outputs, it may exploit reward functions in unexpected ways.

### Resources

- [From $P(y|x)$ to $P(y)$: Investigating Reinforcement Learning in Pre-train Space](http://arxiv.org/abs/2604.14142v1): The primary research paper detailing these concepts.

Understanding the interplay between \(P(y|x)\) and \(P(y)\) clarifies what reinforcement learning can and cannot achieve in LLM fine-tuning. For developers, this means setting realistic expectations and designing workflows that combine base model improvements with RLVR for best results.

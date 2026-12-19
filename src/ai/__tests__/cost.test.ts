import { estimateCostUsd, estimateTokens, formatCostUsd } from '../cost';

describe('estimateCostUsd', () => {
  test('uses $4 per million input and $20 per million output tokens', () => {
    expect(estimateCostUsd({ inputTokens: 1_000_000, outputTokens: 0 })).toBeCloseTo(4);
    expect(estimateCostUsd({ inputTokens: 0, outputTokens: 1_000_000 })).toBeCloseTo(20);
  });

  test('adds input and output for a mixed call', () => {
    // 2,000 input = $0.008, 500 output = $0.01
    expect(estimateCostUsd({ inputTokens: 2000, outputTokens: 500 })).toBeCloseTo(0.018, 10);
  });

  test('is zero for zero tokens', () => {
    expect(estimateCostUsd({ inputTokens: 0, outputTokens: 0 })).toBe(0);
  });
});

describe('formatCostUsd', () => {
  test('shows small amounts with more precision', () => {
    expect(formatCostUsd(0)).toBe('$0.00');
    expect(formatCostUsd(0.0018)).toBe('$0.0018');
    expect(formatCostUsd(1.5)).toBe('$1.50');
  });
});

test('estimateTokens approximates four characters per token and is never zero', () => {
  expect(estimateTokens('')).toBe(1);
  expect(estimateTokens('abcdefgh')).toBe(2);
});

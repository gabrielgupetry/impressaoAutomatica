import { describe, it, expect } from 'vitest';
import { leftOutMessage } from '../src/messages';

describe('leftOutMessage', () => {
  it('nada quando todos entraram', () => expect(leftOutMessage([])).toBeNull());
  it('um arquivo', () =>
    expect(leftOutMessage(['a.pdf'])).toBe('1 arquivo ficou de fora da impressão: a.pdf'));
  it('vários arquivos', () =>
    expect(leftOutMessage(['a.pdf', 'b.pdf'])).toBe('2 arquivos ficaram de fora da impressão: a.pdf, b.pdf'));
});

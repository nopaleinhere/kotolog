import { describe, expect, it } from '@rstest/core';

import { parseSharedContent } from '../shared/services/shareCapture';

describe('shareCapture (KTL-047)', () => {
  it('detects YouTube links and recommends timer mode with subject as title', () => {
    const parsed = parseSharedContent({
      subject: 'Frieren Episode 1 Review',
      text: 'https://youtu.be/abc123',
    });
    expect(parsed.url).toBe('https://youtu.be/abc123');
    expect(parsed.suggestedMedia).toBe('youtube');
    expect(parsed.recommendedMode).toBe('timer');
    expect(parsed.suggestedTitle).toBe('Frieren Episode 1 Review');
  });

  it('detects Spotify podcast links', () => {
    const parsed = parseSharedContent({
      subject: '',
      text: 'Dengarkan episode ini https://open.spotify.com/episode/123',
    });
    expect(parsed.suggestedMedia).toBe('podcast');
    expect(parsed.recommendedMode).toBe('timer');
    expect(parsed.suggestedTitle).toBe('Dengarkan episode ini');
  });

  it('treats plain text quotes as phrasebook captures', () => {
    const parsed = parseSharedContent({
      subject: '',
      text: '継続は力なり',
    });
    expect(parsed.url).toBeNull();
    expect(parsed.suggestedMedia).toBe('article');
    expect(parsed.recommendedMode).toBe('phrasebook');
    expect(parsed.suggestedSentence).toBe('継続は力なり');
  });
});

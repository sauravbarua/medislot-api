const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

export interface EmailBody {
  firstName: string;
  paragraphs: string[];
  button?: { label: string; url: string };
}

export function emailLayout({ firstName, paragraphs, button }: EmailBody) {
  const lines = [`Bonjour ${firstName},`, ...paragraphs];
  const link = button ? [`${button.label} : ${button.url}`] : [];
  const text = [...lines, ...link, 'L’équipe Medislot'].join('\n\n');

  const html = [
    '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">',
    '<h1 style="color:#0f766e">Medislot</h1>',
    ...lines.map((line) => `<p>${escapeHtml(line)}</p>`),
    button
      ? `<p><a href="${escapeHtml(button.url)}" style="background:#0f766e;color:#fff;padding:12px 18px;border-radius:6px;text-decoration:none">${escapeHtml(button.label)}</a></p>`
      : '',
    '<p>L’équipe Medislot</p>',
    '</div>',
  ].join('\n');

  return { text, html };
}

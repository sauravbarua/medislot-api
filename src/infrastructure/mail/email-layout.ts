const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const BRAND_COLOR = '#0f766e';
const DANGER_COLOR = '#b91c1c';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

export interface EmailBody {
  firstName: string;
  paragraphs: string[];
  button?: { label: string; url: string; danger?: boolean };
}

export function emailLayout({ firstName, paragraphs, button }: EmailBody) {
  const lines = [`Bonjour ${firstName},`, ...paragraphs];
  const link = button ? [`${button.label} : ${button.url}`] : [];
  const text = [...lines, ...link, 'L’équipe Medislot'].join('\n\n');
  const buttonColor = button?.danger ? DANGER_COLOR : BRAND_COLOR;

  const html = [
    '<div style="font-family:Arial,sans-serif;max-width:560px;margin:auto">',
    `<h1 style="color:${BRAND_COLOR}">Medislot</h1>`,
    ...lines.map((line) => `<p>${escapeHtml(line)}</p>`),
    button
      ? `<p><a href="${escapeHtml(button.url)}" style="background:${buttonColor};color:#fff;padding:12px 18px;border-radius:6px;text-decoration:none">${escapeHtml(button.label)}</a></p>`
      : '',
    '<p>L’équipe Medislot</p>',
    '</div>',
  ].join('\n');

  return { text, html };
}

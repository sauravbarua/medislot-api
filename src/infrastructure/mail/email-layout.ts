const ENTITIES: Record<string, string> = {
  '&': '&amp;',
  '<': '&lt;',
  '>': '&gt;',
  '"': '&quot;',
  "'": '&#39;',
};

const BRAND_COLOR = '#107ACA';
const NAVY_COLOR = '#0A2B4E';
const DANGER_COLOR = '#b91c1c';
const LINE_COLOR = '#d9e6f2';

export function escapeHtml(value: string): string {
  return value.replace(/[&<>"']/g, (character) => ENTITIES[character]);
}

export interface AppointmentCard {
  heading: string;
  date: string;
  time: string;
  doctor: string;
  place: string;
  calendarUrl?: string;
  detailsUrl: string;
  cancelUrl?: string;
}

export interface EmailBody {
  firstName: string;
  paragraphs: string[];
  button?: { label: string; url: string; danger?: boolean };
  card?: AppointmentCard;
}

const CANCEL_LABEL = 'Annuler le rendez-vous';
const CANCEL_TEXT =
  'Si vous ne pouvez pas venir, annulez votre rendez-vous dès que possible.';

function linkButton(label: string, url: string, color: string, filled: boolean) {
  const colors = filled
    ? `background:${color};color:#ffffff`
    : `background:#ffffff;color:${color}`;
  return `<p style="margin:12px 0"><a href="${escapeHtml(url)}" style="display:block;${colors};border:2px solid ${color};padding:12px 18px;border-radius:8px;text-align:center;font-weight:bold;text-decoration:none">${escapeHtml(label)}</a></p>`;
}

function cardHtml(card: AppointmentCard): string[] {
  const centered = 'margin:6px 0;text-align:center';
  return [
    `<h2 style="margin:24px 0 12px;color:${NAVY_COLOR};font-size:24px;text-align:center">${escapeHtml(card.heading)}</h2>`,
    `<p style="${centered};font-weight:bold">${escapeHtml(card.date)} · ${escapeHtml(card.time)}</p>`,
    `<p style="${centered}">${escapeHtml(card.doctor)}</p>`,
    `<p style="${centered}">${escapeHtml(card.place)}</p>`,
    card.calendarUrl
      ? linkButton('Ajouter à Google Agenda', card.calendarUrl, BRAND_COLOR, true)
      : '',
    linkButton('Afficher les détails', card.detailsUrl, BRAND_COLOR, !card.calendarUrl),
    ...(card.cancelUrl
      ? [
          `<hr style="border:0;border-top:1px solid ${LINE_COLOR};margin:24px 0">`,
          `<h3 style="margin:0 0 8px;color:${NAVY_COLOR};text-align:center">Un imprévu ?</h3>`,
          `<p style="margin:0 0 12px;text-align:center">${CANCEL_TEXT}</p>`,
          `<p style="margin:0;text-align:center"><a href="${escapeHtml(card.cancelUrl)}" style="color:${DANGER_COLOR};font-weight:bold;text-decoration:none">${CANCEL_LABEL}</a></p>`,
        ]
      : []),
  ];
}

function cardText(card: AppointmentCard): string[] {
  return [
    card.heading,
    `${card.date} à ${card.time}`,
    card.doctor,
    card.place,
    ...(card.calendarUrl ? [`Ajouter à Google Agenda : ${card.calendarUrl}`] : []),
    `Afficher les détails : ${card.detailsUrl}`,
    ...(card.cancelUrl ? [`${CANCEL_TEXT}\n${CANCEL_LABEL} : ${card.cancelUrl}`] : []),
  ];
}

export function emailLayout({ firstName, paragraphs, button, card }: EmailBody) {
  const lines = [`Bonjour ${firstName},`, ...paragraphs];
  const link = button ? [`${button.label} : ${button.url}`] : [];
  const text = [
    ...lines,
    ...link,
    ...(card ? cardText(card) : []),
    'L’équipe Medislot',
  ].join('\n\n');

  const html = [
    '<div style="background:#f3f7fb;padding:24px 12px;font-family:Arial,sans-serif">',
    `<div style="max-width:560px;margin:auto;background:#ffffff;border:1px solid ${LINE_COLOR};border-radius:12px;overflow:hidden">`,
    `<div style="background:${BRAND_COLOR};padding:18px 24px;color:#ffffff;font-size:24px;font-weight:bold">Medislot</div>`,
    `<div style="padding:24px;color:${NAVY_COLOR};line-height:1.5">`,
    ...lines.map((line) => `<p style="margin:0 0 12px">${escapeHtml(line)}</p>`),
    button
      ? linkButton(
          button.label,
          button.url,
          button.danger ? DANGER_COLOR : BRAND_COLOR,
          true,
        )
      : '',
    ...(card ? cardHtml(card) : []),
    '<p style="margin:24px 0 0">L’équipe Medislot</p>',
    '</div>',
    '</div>',
    '</div>',
  ].join('\n');

  return { text, html };
}

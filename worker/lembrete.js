// Quando lembrar: às 7h do dia do horário. Quem serve antes das 9h é lembrado às 19h da
// véspera, senão o aviso chegaria em cima da hora. Horário de Brasília (UTC-3, sem horário de verão).
const HORA = 3600e3;
export const dia = (ms) => new Date(ms - 3 * HORA).toISOString().slice(0, 10);

/** Texto do lembrete, ou null se ainda não é hora (ou se o horário já começou). */
export function lembrete(turno, agora) {
  if (!/^\d{4}-\d\d-\d\d$/.test(turno.date) || !/^\d\d:\d\d$/.test(turno.start)) return null;
  const inicio = Date.parse(`${turno.date}T${turno.start}:00-03:00`);
  const setehoras = Date.parse(`${turno.date}T07:00:00-03:00`);
  const quando = turno.start < "09:00" ? setehoras - 12 * HORA : setehoras;
  if (!(agora >= quando && agora < inicio)) return null;
  return {
    title: `${turno.date === dia(agora) ? "Hoje" : "Amanhã"} você serve às ${turno.start}`,
    body: [turno.escala, turno.lugar, turno.status === "tentative" && "a confirmar"].filter(Boolean).join(" · "),
    ttl: Math.ceil((inicio - agora) / 1000),
  };
}

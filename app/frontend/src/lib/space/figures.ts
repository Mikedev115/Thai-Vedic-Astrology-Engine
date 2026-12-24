// The lines of the twelve constellations of the zodiac, between stars of stars.tsv.
// They are the usual stick figures; the names are those of the catalogue.
const LINES: Record<string, string> = {
  Ari: 'Gam2 Bet Alp 41',
  Tau: 'Bet Eps Del1 Gam The2 Alp Zet, Gam Lam Omi',
  Gem: 'Alp Tau Eps Mu Eta, Alp Bet Del Zet Gam, Del Lam Xi',
  Cnc: 'Iot Gam Del Alp, Del Bet',
  Leo: 'Eps Mu Zet Gam1 Eta Alp The Bet Del Gam1, Del The',
  Vir: 'Bet Eta Gam The Alp, Gam Del Eps, Del Zet Tau',
  Lib: 'Gam Bet Alp2 Sig',
  Sco: 'Bet1 Del Pi, Del Sig Alp Tau Eps Mu1 Zet2 Eta The Iot1 Kap Lam Ups',
  Sgr: 'Gam2 Del Eps Gam2, Del Lam Phi Zet Eps Eta, Phi Sig Tau Zet',
  Cap: 'Alp2 Bet Psi Ome Zet Del Gam Iot The Bet',
  Aqr: 'Eps Bet Alp Gam Zet2 Eta, Alp The Lam Tau2 Del',
  Psc: 'Gam Kap Lam Iot The Gam, Iot Ome Del Eps Mu Nu Alp Omi Eta Phi Tau',
}

/** Pairs of star names, such as Alp Tau and Zet Tau, with the sign they belong to (0 for Aries). */
export const FIGURES: [string, string, number][] = Object.entries(LINES).flatMap(([sky, lines], sign) =>
  lines.split(', ').flatMap((line) => {
    const names = line.split(' ').map((n) => `${n} ${sky}`)
    return names.slice(1).map((n, i): [string, string, number] => [names[i], n, sign])
  }))

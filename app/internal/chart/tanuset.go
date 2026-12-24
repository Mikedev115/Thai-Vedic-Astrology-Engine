package chart

import (
	"fmt"

	"aetoxastro/internal/model"
)

// TanuSet is ตนุเศษ, the planet of the inner self, with the steps that lead to
// it. Signs are 1-12. A count includes both the first and the last sign.
type TanuSet struct {
	Body          model.Body `json:"body"`
	LagnaSign     int        `json:"lagnaSign"`
	LagnaLord     model.Body `json:"lagnaLord"`
	LagnaLordSign int        `json:"lagnaLordSign"`
	FirstCount    int        `json:"firstCount"` // lagna to lagna lord
	Host          model.Body `json:"host"`       // lord of the sign the lagna lord stands in
	HostSign      int        `json:"hostSign"`
	SecondCount   int        `json:"secondCount"` // lagna lord to host
	Product       int        `json:"product"`
	Remainder     int        `json:"remainder"` // product modulo 7; 0 means Saturn
}

// FindTanuSet counts from the lagna to its lord, then from the lord to the lord
// of the sign it stands in, multiplies the two and divides by 7. The remainder
// is the planet's Thai number, 1 Sun to 6 Venus and 0 Saturn, so it is never
// Rahu (th.wikipedia.org "โหราศาสตร์ไทย", maau.app, baankhunyai.com).
//
// Rahu rules Aquarius in both counts, as everywhere else. Thai Wikipedia sends
// the first count to Saturn for an Aquarius lagna, but MyHora uses Rahu, and the
// app follows MyHora. A lagna lord standing in the lagna gives 1 without a
// second count.
func FindTanuSet(d model.Division) (TanuSet, error) {
	if d.LagnaSign < 1 || d.LagnaSign > 12 {
		return TanuSet{}, fmt.Errorf("chart: %d is not a lagna sign", d.LagnaSign)
	}
	signs := map[model.Body]int{}
	for _, p := range d.Placements {
		signs[p.Body] = p.Sign
	}
	r := TanuSet{LagnaSign: d.LagnaSign, LagnaLord: signLords[d.LagnaSign-1]}
	r.LagnaLordSign = signs[r.LagnaLord]
	if r.LagnaLordSign < 1 || r.LagnaLordSign > 12 {
		return TanuSet{}, fmt.Errorf("chart: %s has no sign", r.LagnaLord)
	}
	r.Host = signLords[r.LagnaLordSign-1]
	if r.LagnaLordSign == r.LagnaSign {
		r.Host = r.LagnaLord
	}
	r.HostSign = signs[r.Host]
	if r.HostSign < 1 || r.HostSign > 12 {
		return TanuSet{}, fmt.Errorf("chart: %s has no sign", r.Host)
	}
	r.FirstCount = houseOf(r.LagnaLordSign, r.LagnaSign)
	r.SecondCount = houseOf(r.HostSign, r.LagnaLordSign)
	r.Product = r.FirstCount * r.SecondCount
	r.Remainder = r.Product % 7
	r.Body = model.Planets[(r.Remainder+6)%7]
	return r, nil
}

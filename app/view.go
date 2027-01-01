package main

import (
	"aetoxastro/internal/apicore"
	"aetoxastro/internal/model"
)

// ChartView is one chart, ready to show, see internal/view.
type ChartView = apicore.ChartView

// CompareView is the compatibility of two charts.
type CompareView = apicore.CompareView

// Names are the Thai names the UI shows.
type Names = apicore.Names

func allNames() Names { return apicore.AllNames() }

func read(b model.BirthData) (ChartView, error) { return apicore.Read(b) }

func compare(a, b model.BirthData) (CompareView, error) { return apicore.Compare(a, b) }

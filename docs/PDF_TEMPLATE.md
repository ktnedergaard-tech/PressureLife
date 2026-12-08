# PDF-skabelon

Ugerapporten genereres i `src/lib/pdf.ts` (`buildReportPdf`). Den indeholder i dag: header, profilfakta, nøgletal (uge vs. forrige uge), tabel med **seneste 3 dages blodtryksmålinger**, sammenfatning, mulige sammenhænge, hvad der går godt/kan forbedres og anbefalinger.

Når den endelige skabelon foreligger, tilpasses layoutet i `buildReportPdf` (farver, logo, kolonner, rækkefølge). Datagrundlaget (`WeeklyReportData.last3Days`) ændres ikke.

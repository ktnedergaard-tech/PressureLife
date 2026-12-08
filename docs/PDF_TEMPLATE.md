# PDF – måleskema og ugerapport

**Side 1 – Skema til hjemmeblodtryksmåling** (`src/lib/homeSheet.ts`) følger lægens udleverede skema:
vejledningsboks, Navn / Cpr.nr / Læge / Højde / Vægt, og 3 dage × (inden morgenmaden 1–3, inden aftensmaden 1–3) + gennemsnit
for systolisk, diastolisk og puls. Udfyldes automatisk med de **3 seneste dage med målinger**:
- Morgenkolonner: målinger med tidspunkt *morgen* (nat medregnes). Aftenkolonner: *eftermiddag* og *aften*.
- Højst 3 målinger pr. tidspunkt (de seneste). Gennemsnit beregnes af dagens viste målinger.
- Cpr.nr. gemmes bevidst ikke i appen (dataminimering) og skrives på i hånden. Lægens navn hentes fra profilen.

**Side 2+ – Ugerapport** (`src/lib/pdf.ts`): nøgletal, alle målinger de seneste 3 dage, sammenfatning, mulige sammenhænge og anbefalinger.

Appen kan eksportere skemaet alene ("Kun 3-dages måleskema") eller som første side i ugerapporten.

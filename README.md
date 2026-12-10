# LagnaBirnir – vefsíða

HTML og CSS eru grunnurinn. TypeScript sér um virknina ofan á.

```
index.html        forsíða
thjonusta.html    þjónustusíða
verk.html         myndasafn af verkum (síur + ljósakassi)
samband.html      fyrirspurnarform á sér síðu (?thjonusta=… velur þjónustu fyrirfram)
css/styles.css    allir stílar (litir og letur efst sem CSS-breytur)
src/translations.ts  ensk þýðing á skilaboðum úr TypeScript
content/          allt efni síðunnar (sjá „Vefumsjón“)
src/main.ts       virkni: tungumálaval, valmynd í síma, formprófun, myndaupphleðsla, þjónustutenglar
img/logo-mark.svg merkið (loppa með vatnsdropa)
dist/main.js      þýdd útgáfa af main.ts (síðan notar þessa)
```

## Keyrsla

```bash
npm install       # setur upp TypeScript
npm run build     # þýðir src/main.ts -> dist/main.js
npm run watch     # þýðir sjálfkrafa við hverja breytingu
```

Opnaðu svo `index.html` í vafra, eða notaðu t.d. Live Server í VS Code.

## Bæta við mynd af verki

Í vefumsjóninni: **Verkin (myndir) → Add**. Eða handvirkt: settu myndina í `img/verk/` og bættu færslu
efst í `content/verk.json`. Staðgenglamyndirnar `verk-01.svg` til `verk-06.svg` má eyða þegar alvöru myndir eru komnar.

## Vefumsjón (Pages CMS)

Texti, verkin og stillingar eru ekki lengur skrifuð beint í HTML heldur geymd í `content/`:

```
content/textar/forsida.json       texti á forsíðu (íslenska + enska)
content/textar/thjonusta.json     texti á þjónustusíðu
content/textar/verk.json          texti á verkasíðu
content/textar/samband.json       texti á Hafa samband-síðunni
content/textar/sameiginlegt.json  haus, fótur, form og það sem er á fleiri en einni síðu
content/verk.json                 myndirnar af verkunum
content/stillingar.json           símanúmer, netfang, mynd af Birni
.pages.yml                        segir Pages CMS hvaða reitir eru í boði
```

Björn skráir sig inn á **app.pagescms.org**, velur síðuna og breytir í formi:
- **Verkin (myndir):** bæta við verki = hlaða upp mynd, velja flokk, skrifa titil og lýsingu (íslensku og ensku).
  Hakað við „Sýna á forsíðu“ = birtist undir „Nýleg verk“ (fyrstu þrjú).
- **Stillingar:** sími, netfang (birtist bara ef það er fyllt út) og mynd af honum á forsíðunni.
- **Texti – …:** allur texti síðunnar, íslenska og enska hlið við hlið. Línubil í fyrirsögn = ný lína á síðunni.
  Ef enska reiturinn er tómur birtist íslenskan.

Pages CMS vistar breytinguna í GitHub og Netlify uppfærir síðuna sjálfkrafa (tekur um mínútu).

**Þegar þú forritar:** HTML-skrárnar innihalda líka íslenska textann (sem varaútgáfu og fyrir leitarvélar),
en það sem stendur í `content/` vinnur. Nýr texti: settu `data-t="lykill"` á elementið og bættu lyklinum í
rétta JSON-skrá og í `.pages.yml`. Skilaboð sem TypeScript býr til (villuboð o.fl.) eru í `src/translations.ts`.

**Mikilvægt:** `fetch` virkar ekki ef `index.html` er opnuð beint sem skrá. Notaðu Live Server (eða aðra
vefþjóna). `?lang=en` aftan við slóð opnar ensku beint.

## Eftir að gera

- **Símanúmer og netfang:** breytt í vefumsjóninni undir Stillingar (`content/stillingar.json`).
- **Mynd af Birni:** hlaða henni upp í vefumsjóninni undir Stillingar.
- **Formið (Netlify Forms):** Formið heitir `fyrirspurn` og er merkt `data-netlify="true"`. Í Netlify þarf einu sinni að:
  1. **Forms → Enable form detection** og svo **Deploys → Trigger deploy** (svo Netlify finni formið).
  2. **Project configuration → Notifications → Emails and webhooks → Form submission notifications → Add notification → Email notification**,
     velja formið `fyrirspurn` og netfangið sem á að fá fyrirspurnirnar.
  Fyrirspurnir og myndir sjást líka undir **Forms** í Netlify. Myndir eru minnkaðar í vafranum (Netlify leyfir mest 8 MB í hverri sendingu)
  og sendar sem `mynd1`–`mynd5`. Í Live Server er ekkert sent – formið skrifar bara í console.

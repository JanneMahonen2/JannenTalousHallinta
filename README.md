# JannenTalousHallinta – OmaTalous

Suomenkielinen budjetti- ja ennustesovellus opiskeluajalle ja työelämään. Käyttöliittymä on tehty Reactilla ja TypeScriptillä. Palvelinpuolen tietokantaa tai kirjautumista ei tarvita.

## Käynnistys

Käytä Node.js-versiota 20.19 tai uudempaa 20.x-versiota tai vähintään versiota 22.12.

Asenna riippuvuudet komennolla `npm ci` ja käynnistä Vite komennolla `npm run dev`. Avaa Viten ilmoittama osoite. `npm run build` tarkistaa tyypit ja tuottaa kansion `dist`. `npm run preview` näyttää tuotantoversion eri osoitteessa.

## Käyttö

1. Valitse asetuksista **Aloita tyhjästä** tai muokkaa esimerkkiä. Anna käteen jäävät tulot itse. Lisää kulut, lainat ja tilit omiksi budjettierikseen.
2. **Budjetti** toistaa perusbudjetin joka kuukausi. Valitse kuukauden nimellä merkitty välilehti, jos muutat vain tietyn kuukauden tuloja tai eriä. Kategorioiden nimet, tyypit ja tilien alkusaldot ovat yhteisiä. Lukitus suojaa jakoviivoilta ja siirroilta.
3. **Yleiskatsaus** näyttää päivä- ja viikko-osuudet valitun kuukauden pituuden mukaan. Vuosi kattaa seuraavat 12 kuukautta valittu kuukausi mukaan lukien. Avaa vuosiennuste nettovarallisuuden otsikosta.
4. **Strategiat** vertailee yhden lukitsemattoman lainan ja sijoituksen yhteisen kuukausierän jakoja. Nykyinen jako, ääriarvot ja välipisteet simuloidaan taustasäikeessä. Vertailuperuste on valitun jakson lopun nettovarallisuuden painotettu keskiarvo perus- ja heikossa skenaariossa. Heikko tuotto on vuosituotto vähennettynä puolella volatiliteetista prosenttiyksikköinä. Tämä on herkkyystarkastelu, ei todennäköisyysennuste. Laskennallinen vähimmäiserä perustuu jäljellä olevaan laina-aikaan ja saldoon.
5. Valitse **Budjetti → Lisää hankinta** tai vaihda olemassa olevan kategorian tyypiksi **Hankinta**. Säästötilin muuntaminen tuo saldon ja tavoitteen mukana. Anna ostohinta ja kuukausierä. Älä laske hankintaan jo säästettyä summaa toiseen kertaan tilisaldoissa.
6. **Hankinnat** näyttää budjetin kaikki hankinnat. Valitse yksi ja vertaile kahta vaihtoehtoa. Muut hankinnat, kuukausipoikkeukset ja tilit säilyvät mukana. Vain maksutavan vahvistaminen tai budjettirivin muokkaaminen muuttaa suunnitelmaa.

Budjettipalkin kahva siirtää rahaa 5 € kerrallaan. Vastaparina on seuraava vapaa erä, jossa on rahaa, tai jakamaton summa. Lukitut erät ja kiinteät osamaksut ohitetaan. Kahvaa painamalla näet, mitä eriä muutat.

Nettovarallisuuden kuvaajassa voit napauttaa kuukautta tai vetää sormea vaakasuunnassa. Arvot jäävät näkyviin, kunnes napautat kuvaajan ulkopuolelle. Tietokoneella voit käyttää hiirtä tai siirtyä kuvaajaan sarkaimella ja selata kuukausia nuolinäppäimillä.

## Hankintojen laskenta

- **Säästä ensin** kerryttää kuukausieriä korottomasti ja ostaa, kun hinta on koossa. Ylijäämä ja myöhemmät erät siirtyvät valittuun kohteeseen tai käteiseksi.
- **Kertamaksu nyt** käyttää ensin hankinnan omat säästöt, sitten lukitsemattomia säästötilejä ilman tavoitetta budjetin järjestyksessä. Samoja varoja ei käytetä kahteen ostoon. Jos jo valitun kertamaksun rahat eivät enää riitä, ennuste varoittaa ja simuloi säästämistä.
- **Laina / osamaksu** käyttää säästöt omarahoituksena. Hinta, vuosikorko ja maksuaika määräävät annuiteetin, joka pyöristetään ylöspäin euroon. Kuukausivarauksesta jäljelle jäävä osuus siirtyy heti valittuun kohteeseen. Esimerkiksi 4 000 € korottomana 24 kuukaudelle vie 387 € varauksesta 167 €/kk ja vapauttaa 220 €/kk. Viimeinen erä kattaa vain jäljellä olevan velan korkoineen. Sen jälkeen koko varaus käyttökuluja lukuun ottamatta vapautuu.
- **Ota käyttöön budjetissa** vahvistaa vertailun valinnan. Budjetin jakopalkki ja kohteen kuukausisumma sisältävät siirron automaattisesti. Muokkaa koko varausta hankintariviltä. Paluu säästämiseen poistaa automaattisen siirron ja säilyttää sijoituksen oman kuukausierän. Ilman kohdetta erotus jää jakamatta.
- **Älä osta** sijoittaa hankinnan omat säästöt ja kuukausierät valittuun sijoitukseen tai jättää ne käteiseksi, jos sijoituksia ei ole. Tämä on vain vertailu.

Omahankinnan jälleenmyyntiarvo on oletuksena nolla. Auton ja asunnon arvo alkaa ostohinnasta. Valinnaiset käyttökulut vähennetään kuukausierästä ostoa seuraavasta kuukaudesta lähtien. Vuokra ei poistu automaattisesti. Vanhan version vahvistettu varaus muunnetaan hankintariviksi, ja sen alkusumma siirretään maksutililtä hankintaan. Vahvistamaton luonnos avataan erikseen.

## Ennusteen rajat

Valittu kuukausi on ennusteen alku. Kuukauden vaihtaminen ei kirjaa tapahtumia eikä muuta alkusaldoja. Laskenta käyttää nimellisiä vuosikorkoja ja tuottoja jaettuna kahdellatoista ennen kuukauden lopun maksuja. Hankinnan arvonmuutos on vuosittainen prosenttimuutos. Jakamaton tulo jää korottomaksi käteiseksi ja vajaus vähentää käteistä. Kulut, verot, inflaatio, etuudet ja mahdolliset lainahyvitykset eivät sisälly laskelmaan automaattisesti.

## Tiedot ja palautus

JSON-tuonnin enimmäiskoko on 10 Mt. Sovellus tarkistaa tiedoston ennen nykyisten tietojen korvaamista.

Sama selainprofiili, protokolla, palvelinnimi ja portti tarvitaan aiempien tietojen näkemiseen. Esimerkiksi `localhost` ja `127.0.0.1` ovat eri tallennuspaikkoja. **Vie JSON** tallentaa suunnitelman ja esivalinnat tiedostoon. Tee varmuuskopio ennen selaimen vaihtamista tai sivustotietojen tyhjentämistä.

Uusi versio lukee vanhan localStorage-tilan ja esivalinnat, kun IndexedDB-tallennetta ei vielä ole. Viikko- ja vuosierät muunnetaan kokonaisiksi euroiksi kuukaudessa. Linkitetty tili ja kategoria yhdistyvät yhdeksi riviksi. Tarkista erityisesti lainojen jäljellä olevat ajat ja saldot. Vanhan JSON-tiedoston voi myös tuoda asetuksissa.

IndexedDB säilyttää nykyisen ja edellisen tallennuksen samassa transaktiossa. Toisessa välilehdessä tehty muutos estää vanhentuneen version tallennuksen. Vie tällöin kopio ja lataa sivu uudelleen. Paikallinen tallennus ei suojaa selaintietojen poistamiselta.

## Klassinen versio

Alkuperäinen sovellus on tallessa Git-tunnisteella `classic-v1`. Sen voi avata myös uuden sovelluksen asetuksista kohdasta **Avaa klassinen versio**. Erillinen sivu `Frontend/classic.html` käyttää hakemiston `Frontend/classic/` tiedostoja ja vanhaa localStorage-tallennusta. Versioiden välillä ei ole jatkuvaa synkronointia.

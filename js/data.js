// Sisältö: ohjelma, turvallisuus, ruoka ja lähteet. Ei henkilötietoja.

const ex = (id, name, step, extra = {}) => ({ id, name, step, ...extra });
const legs = 5;
const upper = 2.5;

export const PROGRAM = {
  A: [
    ex('legpress', 'Jalkaprässi', legs, { alt: ex('hack', 'Hack-kyykky', legs) }),
    ex('chestpress', 'Rintaprässi laitteessa, neutraali ote', upper, { alt: ex('dbbench', 'Käsipainopenkki, neutraali ote', upper, { unit: 'kg / käsipaino' }) }),
    ex('cablerow', 'Alatalja, neutraali ote', upper, { alt: ex('machinerow', 'Tuettu soutulaite', upper) }),
    ex('rdl', 'Romanialainen maastaveto käsipainoilla', legs, { unit: 'kg / käsipaino', alt: ex('hipthrust', 'Lantionnosto', legs) }),
    ex('deadbug', 'Dead bug', 0, { core: true, bw: true, alt: ex('birddog', 'Bird dog', 0, { core: true, bw: true }) }),
  ],
  B: [
    ex('trapbar', 'Trap bar -maastaveto', legs, { trapbar: true, alt: ex('kbdl', 'Kahvakuulamaastaveto', legs) }),
    ex('pulldown', 'Ylätalja, neutraali ote', upper, { alt: ex('assistpull', 'Avustettu leuanveto, neutraali ote', 0, { unit: 'kg apua' }) }),
    ex('incline', 'Vinopenkkipunnerrus käsipainoilla', upper, { unit: 'kg / käsipaino' }),
    ex('lunge', 'Askelkyykky, käsipainot sivuilla', legs, { unit: 'kg / käsipaino', alt: ex('stepup', 'Askellus korokkeelle', legs, { unit: 'kg / käsipaino' }) }),
    ex('legcurl', 'Reiden koukistus laitteessa', legs),
    ex('pallof', 'Pallof-punnerrus', upper, { core: true }),
  ],
};

export const WARMUP = 'Lämmittely 6 min (soutu tai pyörä) ja 1–2 kevyttä sarjaa ensimmäiseen liikkeeseen.';

export const SAFETY = {
  all: [
    'Rintakipu, huimaus tai poikkeava hengenahdistus: lopeta heti. Hätätilanteessa soita 112.',
    'Sovellus ei anna diagnooseja eikä lääkeohjeita.',
  ],
  statin: 'Kolesterolilääke: voimakas tai laaja lihaskipu, heikkous tai tumma virtsa → lääkäriin heti.',
  ulnar: 'Käden oire: älä nojaa kyynärpäähän äläkä koukista kyynärpäätä syvälle kuorman kanssa. Jos pikkurillin oire herää, keskeytä liike ja vaihda. Jos oire toistuu tai puristusvoima heikkenee, mene lääkärille tai fysioterapeutille.',
  thyroxine: 'Tyroksiini: ota lääke lääkärin ohjeen mukaan samalla tavalla joka päivä. Ruoka, kuitu ja kahvi voivat heikentää imeytymistä. Soijatuotteet sekä kalsium- ja rautavalmisteet vähintään 4 h erilleen. Kun ruokavalio tai paino muuttuu selvästi, kysy lääkäriltä kilpirauhasarvojen tarkistuksesta.',
};

export const PLATE = [
  { label: 'Kasvikset', part: '½' },
  { label: 'Proteiini (kala, kana, liha, palkokasvit)', part: '¼' },
  { label: 'Peruna, täysjyväriisi tai -pasta', part: '¼' },
];

export const MEALS = [
  { name: 'Aamupala', options: [
    'Kaurahiutaleet 80 g, maitorahka 200 g, marjat 150 g, pähkinät 15 g',
    'Ruisleipä 3 viipaletta, 2 kananmunaa, raejuusto 100 g, kasvikset',
    'Kaurahiutaleet 80 g, herneproteiini 30 g, marjat 150 g, pähkinät 15 g (kasvi)',
  ] },
  { name: 'Lounas', options: [
    'Kypsä broileri 150 g, kypsä riisi 200 g, kasvikset 200 g, rypsiöljy 10 g',
    'Lounasravintola: lautasmalli, kalaa tai broileria reilu annos, leipä',
    'Linssikeitto 4 dl, ruisleipä, raejuusto 100 g (kasvi)',
  ] },
  { name: 'Välipala', options: [
    'Ruisleipä 70 g, kalkkunaleikkele 60 g, banaani',
    'Maustamaton skyr tai rahka 200 g ja hedelmä',
    'Ruisleipä 70 g, hummus 50 g ja hedelmä (kasvi)',
  ] },
  { name: 'Päivällinen', options: [
    'Lohi 150 g, perunat 300 g, salaatti, rypsiöljy 10 g',
    'Jauheliha 10 % 150 g (raakana), täysjyväpasta 80 g (kuivana), kasvikset',
    'Tofu 200 g, täysjyväriisi, wokkikasvikset (kasvi)',
  ] },
  { name: 'Iltapala', options: [
    'Raejuusto 150 g',
    'Maitorahka 200 g ja marjat',
    '2 kananmunaa ja ruisleipä',
  ] },
];

// Suuntaa antavat annokset. Lähde: verkkovalmennuspalvelun taulukko (ei virallinen tietokanta).
export const PORTIONS = [
  ['Maitorahka rasvaton', '250 g', 27], ['Raejuusto', '200 g', 24], ['Maustamaton skyr', '150 g', 15],
  ['Kananmuna', '1 kpl', 7], ['Broilerin rintafilee', '150 g raakana', 35], ['Naudan jauheliha 10 %', '100 g raakana', 20],
  ['Lohi', '150 g', 30], ['Tonnikala vedessä', '1 purkki', 30], ['Kaurahiutaleet', '60 g', 8],
  ['Ruisleipä', '70 g', 6], ['Keitetyt linssit tai pavut', '150 g', 13], ['Tofu', '100 g', 13],
];

// Proteiinia g / 100 g. Lähde: Lihatiedotus.
export const PRESETS = [
  { name: 'Broilerin rintafilee', per100: 22.4 },
  { name: 'Kalkkunaleikkele', per100: 17.5 },
  { name: 'Keittokinkku', per100: 17.6 },
  { name: 'Porsaan ulkofilee', per100: 21.5 },
];

export const TIPS = [
  'Säännöllisyys ratkaisee: kaksi treeniä viikossa on tärkeämpää kuin täydellinen ohjelma.',
  'Alussa jätä 3 toistoa varastoon. Tavoite on tekniikka, ei maksimit.',
  'Jaa proteiini 4–5 aterialle.',
  'Täytä puolet lautasesta kasviksilla.',
  'Lisää kuitua vähitellen kohti 35 grammaa päivässä.',
  'Katso painon 7 päivän keskiarvoa, älä yksittäistä aamua.',
  'Kävely on hyvä lisä: tavoittele kohti 150 minuuttia viikossa.',
];

export const WAIST_HOWTO = 'Seisten paljaalta iholta, alimman kylkiluun ja suoliluun harjun puolivälistä (usein noin 2 cm navan yläpuolelta). Uloshengityksen lopussa, 3 mittausta, keskiarvo.';

export const SOURCES = [
  ['Voimaharjoittelu: ACSM 2026', 'https://acsm.org/resistance-training-guideline/'],
  ['Proteiini: Morton ym. 2018', 'https://pubmed.ncbi.nlm.nih.gov/28698222/'],
  ['Painonlaskun vauhti: Garthe ym. 2011 (huippu-urheilijat)', 'https://lida.sport-iat.de/ta/Record/4020442'],
  ['Kansalliset ravitsemussuositukset 2024', 'https://www.ruokavirasto.fi/globalassets/teemat/terveytta-edistava-ruokavalio/ravitsemus--ja-ruokasuositukset/kestavaa-terveytta-ruoasta---kansalliset-ravitsemussuositukset-2024-.pdf'],
  ['Vyötärön mittaus: Työterveyslaitos', 'https://ttl.fi/file-download/download/public/948'],
  ['Tyroksiinin imeytyminen', 'https://pubmed.ncbi.nlm.nih.gov/19942153/'],
  ['Kalsium ja rauta: Mayo Clinic', 'https://www.mayoclinic.org/hypothyroidism/expert-answers/faq-20058536'],
  ['Soija: Mayo Clinic', 'https://newsnetwork.mayoclinic.org/discussion/mayo-clinic-q-and-a-hypothyroidism-and-dietary-challenges'],
  ['Statiinit ja lihasoireet: Mayo Clinic', 'https://www.mayoclinic.org/rhabdomyolysis/expert-answers/faq-20057817'],
  ['Kyynärhermo: MSD Manual', 'https://www.msdmanuals.com/home/bone-joint-and-muscle-disorders/hand-disorders/cubital-tunnel-syndrome'],
  ['Annostaulukko: Coachway (suuntaa antava)', 'https://coachway.io/fi/proteiinin-tarve/'],
  ['Liha ja leikkeleet: Lihatiedotus', 'https://www.lihatiedotus.fi/media/aineistot/pdf/tiesitko-taman-lihasta.pdf'],
];

// Builds the recipe library (src/data/library/) from the Wikibooks Cookbook, whose text is free to reuse under CC BY-SA 4.0.
// Run it by hand when the library should be refreshed; the site never contacts Wikibooks itself.
//
//   1. Download enwikibooks-latest-pages-articles.xml.bz2 from https://dumps.wikimedia.org/enwikibooks/latest/
//   2. bzip2 -dc enwikibooks-latest-pages-articles.xml.bz2 | node scripts/build-library.mjs photos.json
//
// photos.json keeps what Wikimedia Commons says about each picture (licence and author) between runs. Pictures it doesn't
// know yet are looked up slowly, because Commons limits how fast it may be asked. Nothing here is written by AI.
import { existsSync, mkdirSync, readdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { createInterface } from 'node:readline';
import { pathToFileURL } from 'node:url';
import { estimateMinutes, minutesIn } from '../src/lib/duration.ts';
import { parseIngredientLine, singularKey, toUnit } from '../src/engine/units.ts';

export const SHARDS = 32;
const OUT = new URL('../src/data/library/', import.meta.url);

// ---------- wikitext → plain text ----------

const ENTITIES = { nbsp: ' ', amp: '&', lt: '<', gt: '>', quot: '"', ndash: '–', mdash: '—', deg: '°', frac12: '½', frac14: '¼', frac34: '¾', frac13: '⅓', frac23: '⅔', frac18: '⅛', times: '×', eacute: 'é', egrave: 'è', ntilde: 'ñ', rsquo: '’', lsquo: '‘', hellip: '…', thinsp: ' ', ccedil: 'ç', uuml: 'ü', ouml: 'ö', auml: 'ä', frasl: '/', minus: '-' };
const entities = (s) => s.replace(/&(?:#(\d+)|#x([\da-f]+)|(\w+));/gi, (all, dec, hex, name) => (dec ? String.fromCodePoint(+dec) : hex ? String.fromCodePoint(parseInt(hex, 16)) : (ENTITIES[name.toLowerCase()] ?? all)));

/** Removes [[File:…]], whose caption may hold links of its own. */
function withoutFiles(s) {
  for (let at; (at = s.search(/\[\[\s*(?:file|image)\s*:/i)) >= 0; ) {
    let depth = 0;
    let end = at;
    for (; end < s.length; end++) {
      if (s.startsWith('[[', end)) depth++, end++;
      else if (s.startsWith(']]', end) && (end++, --depth === 0)) break;
    }
    s = s.slice(0, at) + s.slice(end + 1);
  }
  return s;
}

const TEMPLATES = [
  [/\{\{\s*(?:convert|cvt)\s*\|\s*([^|{}]+)\|\s*(?:-|–|to|by|x)\s*\|\s*([^|{}]+)\|\s*([^|{}]+)[^{}]*\}\}/gi, (_, a, b, u) => `${a}–${b} ${unitOf(u)}`],
  [/\{\{\s*(?:convert|cvt)\s*\|\s*([^|{}]+)\|\s*([^|{}]+)[^{}]*\}\}/gi, (_, n, u) => `${n.replace('+', ' ')} ${unitOf(u)}`],
  [/\{\{\s*(?:frac|fraction|sfrac)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\}\}/gi, '$1 $2/$3'],
  [/\{\{\s*(?:frac|fraction|sfrac)\s*\|\s*(\d+)\s*\|\s*(\d+)\s*\}\}/gi, '$1/$2'],
  [/\{\{\s*(?:lang|nihongo)\s*\|[^|{}]*\|\s*([^|{}]+)[^{}]*\}\}/gi, '$1'],
  [/\{\{\s*(?:text default color|nowrap|cookwork|cb|w)\s*\|\s*([^|{}]+)[^{}]*\}\}/gi, '$1'],
  [/\{\{\s*(?:reflist|citation|cite \w+|see also|clarify|raw-eggs|warning|div col|div col end|efn|main|wikipedia|cn|citation needed|recipe|incomplete recipe|clear|-)\b[^{}]*\}\}/gi, ''],
];
const unitOf = (u) => ({ C: '°C', F: '°F', in: 'inch', lb: 'lb', usfloz: 'fl oz', impfloz: 'fl oz', floz: 'fl oz' })[u.trim()] ?? u.trim();

export function plain(wikitext) {
  let s = withoutFiles(wikitext.replace(/<!--[\s\S]*?-->/g, '').replace(/<ref[^>]*\/>/gi, '').replace(/<ref[\s\S]*?<\/ref>/gi, ''));
  s = entities(s);
  for (const [re, to] of TEMPLATES) s = s.replace(re, to);
  return s
    .replace(/\[\[\s*category:[^\]]*\]\]/gi, '')
    .replace(/\[\[(?:[^\]|]*\|)([^\]|]*)\]\]/g, '$1')
    .replace(/\[\[([^\]]*)\]\]/g, (_, target) => target.replace(/^.*[:/]/, '').replace(/#.*/, ''))
    .replace(/\[https?:\/\/\S+\s+([^\]]+)\]/g, '$1')
    .replace(/<br\s*\/?>/gi, ' ')
    .replace(/<\/?(?:small|big|b|i|u|sup|sub|span|div|center|nowiki|p|ul|ol|li|s|em|strong|code)\b[^>]*>/gi, '')
    .replace(/'{2,}/g, '')
    .replace(/(\d)\s*⁄\s*(\d)/g, '$1/$2')
    .replace(/[\u200b-\u200f\ufeff]/g, '')
    .replace(/[ \t\u00a0\u2009]+/g, ' ')
    .trim();
}
/** Something the steps above could not read is still in there. */
const unread = (s) => /[{}|[\]<>]|https?:|__/.test(s);

// ---------- one page ----------

const field = (box, name) => box.match(new RegExp(`\\|\\s*${name}\\s*=\\s*([^\\n]*?)\\s*(?=\\n|$|\\|\\s*\\w+\\s*=)`, 'i'))?.[1] ?? '';

/** The {{Recipe summary}} box as its inside text. */
function summaryOf(text) {
  const at = text.search(/\{\{\s*recipe ?summary/i);
  if (at < 0) return '';
  for (let i = at, depth = 0; i < text.length; i++) {
    if (text.startsWith('{{', i)) depth++, i++;
    else if (text.startsWith('}}', i) && (i++, --depth === 0)) return text.slice(at + 2, i - 1);
  }
  return '';
}

/** A page's text cut at its headings: [level, heading, body]. */
function sectionsOf(text) {
  const parts = text.split(/^(={2,5})\s*(.*?)\s*={2,5}\s*$/m);
  const out = [[1, '', parts[0]]];
  for (let i = 1; i < parts.length; i += 3) out.push([parts[i].length, plain(parts[i + 1]).replace(/:$/, ''), parts[i + 2]]);
  return out;
}
/** The section with this name, and the smaller ones inside it. */
function sectionsIn(sections, name) {
  const at = sections.findIndex(([, h]) => name.test(h));
  if (at < 0) return [];
  const level = sections[at][0];
  const end = sections.findIndex(([l], i) => i > at && l <= level);
  return sections.slice(at, end < 0 ? undefined : end).map(([, h, body], i) => [i ? h : '', body]);
}

const AMOUNT = '(?:about |approx\\.? |~)?[\\d½¼¾⅓⅔⅛⅜⅝⅞.,/–\\- ]+\\s*(?:g|gm|grams?|kg|kilograms?|ml|milliliters?|millilitres?|l|lit(?:er|re)s?|dl|cl|oz|ounces?|fl\\.? ?oz\\.?|fluid ounces?|lbs?\\.?|pounds?|cups?|tbsp|tablespoons?|tsp|teaspoons?|pints?|quarts?|gallons?|cm|inch(?:es)?|in|sticks?|°C|°F)\\.?';
const AMOUNTS_ONLY = new RegExp(`\\s*\\((?:${AMOUNT})(?:\\s*(?:[/,;=]|or|to)\\s*(?:${AMOUNT}))*\\)`, 'gi');
const METRIC = /(\d[\d.,]*)\s*(g|grams?|kg|kilograms?|ml|milliliters?|l)\b/i;

/** One amount a line: "6 oz (170 g) crab" → "170 g crab", "½ cup (120 ml) cream" → "½ cup cream". A second amount would stay behind when the recipe is scaled. */
export function ingredientLine(wikitext) {
  let s = plain(wikitext).replace(/^[*#:;\s]+/, '').replace(/\s+([,.;)])/g, '$1').replace(/^(?:~|(?:about|approximately|approx\.?|around|roughly)\s)\s*(?=[\d½¼¾⅓⅔⅛])/i, '').replace(/^(\d+)\s*-\s*(?=(?:oz|ounce|inch|lb|pound)\b)/i, '$1 ');
  const shown = s.match(AMOUNTS_ONLY)?.[0];
  s = s.replace(AMOUNTS_ONLY, '');
  const { unit } = parseIngredientLine(s);
  const metric = shown?.match(METRIC);
  if (metric && (unit === 'oz' || unit === 'lb')) s = `${metric[1].replace(',', '')} ${metric[2]} ${parseIngredientLine(s).name}`;
  // "2 cups / 480 ml milk", "1 lb / 450 g beef"
  s = s.replace(new RegExp(`^(${AMOUNT})\\s*/\\s*${AMOUNT}\\s+`, 'i'), '$1 ');
  s = s.replace(/^(.{1,9}?)\s+(?:ea|each)\.?\s+/i, '$1 ').replace(/\s+/g, ' ').replace(/[\s,;:.]+$/, '');
  return s;
}

function ingredientsOf(sections) {
  const groups = [];
  let name = '';
  const group = () => (groups.at(-1)?.name === name ? groups.at(-1) : (groups.push({ name, lines: [] }), groups.at(-1)));
  for (const [heading, body] of sections) {
    if (body.includes('{|')) return null; // a table: amounts in columns
    name = heading;
    for (const line of body.split('\n')) {
      const l = line.trim();
      if (/^;/.test(l) || /^'{3}[^']+'{3}:?$/.test(l)) name = plain(l.replace(/^;/, '')).replace(/:$/, ''); // ";For the sauce"
      else if (/^[*#]/.test(l)) {
        const text = ingredientLine(l);
        if (text) group().lines.push(text);
      }
    }
  }
  return groups.filter((g) => g.lines.length);
}

function stepsOf(sections) {
  const steps = [];
  for (const [heading, body] of sections) {
    if (body.includes('{|')) return null;
    if (/^(?:method|variation|option|alternat|version)/i.test(heading) && steps.length) return null; // two ways to cook it: not one list of steps
    let first = true;
    const listed = /^#/m.test(body);
    for (const line of body.split('\n')) {
      const l = line.trim();
      if (!l || (listed && !l.startsWith('#'))) continue;
      const text = plain(l.replace(/^[#*:;\s]+/, ''));
      if (!text) continue;
      if (/^#[#*:]/.test(l) && !first) steps[steps.length - 1] += ` ${text}`; // a point under a step belongs to it
      else {
        steps.push(first && heading && !/^(?:procedure|preparation|cooking|assembly|directions?|instructions?)$/i.test(heading) ? `${heading}: ${text}` : text);
        first = false;
      }
    }
  }
  return steps.filter((s) => !/^(?:enjoy|serve and enjoy|bon app[eé]tit)[!. ]*$/i.test(s));
}

const COURSES = [
  ['breakfast', /^(?:breakfast|pancake|waffle|porridge|omelette?|granola|cereal|recipes for (?:pancakes|waffles|omelettes?|porridges?))/i, /\b(?:pancakes?|waffles?|porridge|omelett?es?|scrambled|upma|poha|idli|dosa|granola|oatmeal|breakfast|french toast|crepes?|congee)\b/i],
  ['soup', /^(?:soup|stew|chili|recipes for (?:soup|stew|chili)|broth)/i, /\b(?:soup|stew|chowder|broth|bisque|goulash|gumbo)\b/i],
  ['salad', /^(?:salad|recipes for salad)(?! dressing)/i, /\bsalad\b(?! dressing)/i],
  ['bread', /^(?:bread|flatbread|cornbread|biscuit|scone|recipes for (?:bread|flatbread|rolls|biscuits|scones|buns))/i, /\b(?:bread|naan|roti|chapati|paratha|focaccia|bagels?|baguette|buns?|rolls|scones?|puri|tortillas?)\b/i],
  ['dessert', /^(?:dessert|cake|cookie|confection|pudding|custard|cheesecake|ice cream|meringue|brownie|frosting|candy|muffin|recipes for (?:dessert|cake|cookies|confections|pudding|custard|brownies|bars|cupcakes|ice cream|pastries|frozen))/i, /\b(?:cakes?|cookies?|brownies?|pudding|ice cream|fudge|halwa|kheer|laddu|ladoo|barfi|burfi|gulab jamun|cheesecake|cupcakes?|tiramisu|sorbet)\b/i],
  ['snack', /^(?:snack|appetizer|dip|fritter|sandwich|dumpling|hamburger|recipes for (?:fritters|sandwiches|dips?|hamburgers|dumplings|appetizers))/i, /\b(?:samosa|pakora|bhaji|fritters?|sandwich(?:es)?|dip|hummus|nachos|fries|chips|bites|spring rolls?|guacamole|burgers?)\b/i],
  ['sauce', /^(?:sauce|condiment|spice mix|salad dressing|marinade|chutney|mayonnaise|pickle|syrup|butter|recipes for (?:sauces|spice|marinade|salad dressing|syrup|pickle|chutney|dressing|jam))/i, /\b(?:sauce|chutney|dressing|marinade|masala powder|spice mix|ketchup|salsa|pesto|gravy|jam|marmalade|mayonnaise|seasoning|pickles?|rub|syrup|vinaigrette)$/i],
  ['drink', /^(?:beverage|smoothie|tea|recipes for (?:beverages|soda))/i, /\b(?:smoothie|lassi|chai|lemonade|milkshake|juice|tea|coffee|cocoa)$/i],
  ['side', /^side dish/i, null],
  ['main', /^(?:main course|dinner|lunch|curry|casserole|pizza|pasta|recipes for (?:curry|casserole|pizza|main))/i, /\b(?:curry|biryani|pulao|lasagn[ae]|casserole|pizza|risotto|stir[- ]fry|roast|paella|spaghetti|macaroni|kebabs?|steak|tacos?|burritos?|enchiladas?)\b/i],
];
const MAIN_BOX = /^(?:chicken|meat|beef|pork|lamb|fish|seafood|rice|pasta|noodle|tofu|turkey|duck|salmon|shrimp|egg|bean|chickpea|vegetable|potato|swallow|macaroni|paneer|dal|lentil|sushi|hamburger|pizza|curry|casserole|eggplant|mushroom) recipes/i;

const CUISINES = [
  ['Indian', /\b(?:indian?|punjabi|bengali|south asian|gujarati|kerala|goan|tamil|maharashtrian|dal) |cuisine of india/i],
  ['South Asian', /pakistan|bangladesh|nepal|sri lanka|bhutan|maldiv/i],
  ['Chinese', /chinese|cantonese|sichuan|szechuan|cuisine of china/i],
  ['Japanese', /japan|sushi/i],
  ['Korean', /korea/i],
  ['Thai', /\bthai/i],
  ['Southeast Asian', /vietnam|indonesia|filipino|philippine|malaysia|singapore|burmese|myanmar|cambodia|laos/i],
  ['Middle Eastern', /middle east|lebanese|lebanon|turkish|turkey\]|iran|persian|israel|arab|iraq|syria|palestin|afghan|yemen/i],
  ['Italian', /italian|italy/i],
  ['French', /french(?! fries)|cuisine of france/i],
  ['Greek', /greek|greece/i],
  ['Spanish & Portuguese', /spanish|spain|portug/i],
  ['British & Irish', /english|british|united kingdom|scottish|scotland|irish|ireland|welsh|wales/i],
  ['European', /albania|alsatian|azerbaijan|armenia|viennese|bavaria|scandinavia|austria|german|hungar|bulgaria|romania|poland|polish|russia|ukrain|dutch|netherlands|belgi|swed|norw|finland|finnish|denmark|danish|swiss|switzerland|czech|slovak|serbia|croatia|georgian|lithuania|latvia|estonia|iceland|maltese|malta/i],
  ['American', /united states|american(?! cuisines)|southern u\.s\.|southwestern|texas|california|cajun|creole|new england|pennsylvania|hawai|canad/i],
  ['Mexican & Tex-Mex', /mexic|tex-mex/i],
  ['Caribbean & Latin American', /caribbean|jamaica|cuba|puerto ric|trinidad|haiti|brazil|peru|argentin|chile an|chilean|colombia|venezuela|ecuador|bolivia|latin america|south american/i],
  ['African', /africa|nigeria|hausa|igbo|yoruba|ethiopia|eritrea|ghana|liberia|uganda|kenya|somali|senegal|egypt|morocc|tunisia|algeria|cape verde|tanzania|cameroon|congo|mali |rwanda|zimbabwe|zambia|sudan|gambia|sierra leone|ivory coast|togo|benin|madagascar|libya/i],
];

const MEAT = /\b(?:meat(?!less)\w*|beef|pork|bacon|ham|hams|gammon|lamb|mutton|goat(?!'?s? (?:cheese|milk))|veal|venison|chicken|hen|cornish|turkey|duck|goose|quail|poultry|rabbit|sausages?|chorizo|salami|pepperoni|prosciutto|pancetta|hot ?dogs?|frankfurters?|bratwurst|steaks?|ribs?|brisket|oxtail|tripe|liver|kidneys?(?! beans?)|offal|giblets?|gizzards?|bones?|marrow|lard|suet|tallow|drippings?|schmaltz|gelatin\w*|jell-?o|marshmallows?|fish|stockfish|salmon|tuna|cod|haddock|tilapia|trout|mackerel|sardines?|anchov\w*|herring|halibut|snapper|catfish|bass|eel|squid|calamari|octopus|shrimps?|prawns?|crab\w*|crayfish|crawfish|lobsters?|clams?|mussels?|oysters?|scallops?|seafood|shellfish|caviar|roe|bison|elk|moose|pheasant|ostrich|partridge|boerewors|biltong|jerky|bouillon|consomm[eé]|worcestershire|snails?|cow skin|ponmo|pomo|kilishi|suya|trotters?|feet|snouts?|hocks?|sirloin|tenderloin|chuck|mince|(?<!vegetable )(?<!vegetarian )(?<!veggie )(?<!mushroom )(?:stock|broth)|maggi|knorr|seasoning cubes?|stock cubes?|pastrami|corned|kielbasa|andouille|surimi|dashi|bonito)\b/i;
const EGG = /\b(?:eggs?|yolks?|mayonnaise|mayo|meringue|egg ?noodles?|lady ?fingers|brioche)\b/i;
const EGGPLANT = /egg[- ]?plants?/gi;

/** Old cookbooks copied whole, things unsafe or unfit for everyone, and pages that are not recipes for a dish. */
const UNFIT = /cannabis|marijuana|hash(?:ish)? (?:brownie|oil)|\bweed\b|cocktail|moonshine|homebrew|home ?brew|\bwine recipes|beer recipes|liqueur|mead\b|dog (?:food|biscuit|treat)|cat food|play ?dough|soap|insect|human|placenta|horse ?meat|whale|dolphin|turtle|raw (?:chicken|meat)|energy drink|supercharger|cowitch|kava\b|limoncello|(?<!hot )(?<!corn )(?<!chili )\bdogs?\b|guinea pig|monkey|bushmeat|tartare|steak tartare|blood/i;
const OLD = /\{\{\s*(?:1881|decameron|hartshorne|beeton|household cyclopedia|gutenberg|oscookbook|incomplete recipe|stub|cleanup|delete|merge|copyvio|rfd|query|now commons)/i;
const SPIRIT = /\b(?:vodka|gin|rum|whisk(?:e)?y|tequila|bourbon|absinthe|schnapps|triple sec|vermouth|champagne|prosecco|beer|wine|brandy|liqueur|everclear|(?:grain|neutral) alcohol)\b/i;

const number = (s) => Number(s.match(/\d+/)?.[0] ?? 0);

/** [minutes, prep minutes when the page tells them apart] */
function timeOf(stated) {
  const s = plain(stated).replace(/\bovernight\b/i, '').replace(/(\d+):(\d\d)/g, '$1 hours $2 minutes');
  const total = s.match(/total[^\d½¼¾]*(.*)/i)?.[1];
  const prep = s.match(/(?:prep\w*|active)[^\d½¼¾]*([^;,/]*?)(?=cook|bak|$|[;,/])/i)?.[1];
  const minutes = Math.round(minutesIn(total ?? s));
  const before = prep ? Math.round(minutesIn(prep)) : 0;
  return [minutes, before < minutes ? before : 0];
}

/** What the page says it is, in one or two short sentences, for the line under the title. */
function taglineOf(intro) {
  const text = plain(intro.replace(/\{\{[\s\S]*?\}\}/g, (t) => (/^\{\{\s*(?:convert|lang)/i.test(t) ? t : ''))).split('\n').map((l) => l.trim()).filter((l) => l.length > 30 && !/^[|*#:{=]/.test(l) && !/^(?:Cookbook|Recipes)\b.*\|/.test(l))[0];
  if (!text || unread(text)) return '';
  let out = '';
  for (const s of text.match(/[^.!?]+[.!?]+(?=\s|$)/g) ?? []) {
    if ((out + s).length > 200) break;
    out += s;
  }
  return /\b(?:I|my|me|we|our|this page|wikibook|see also|recipe (?:below|comes|was))\b/i.test(out) ? '' : out.trim();
}

const photoName = (wikitext) => {
  for (const m of wikitext.matchAll(/(?:\[\[\s*(?:file|image)\s*:\s*|^\s*)([^|\]\n[{}]+?\.(?:jpe?g|png|webp))\s*((?:\|[^\]]*)?)/gim)) {
    if (!/raw|uncooked|ingredient|plant|map|flag|logo|icon/i.test(m[1] + m[2])) return (m[1][0].toUpperCase() + m[1].slice(1)).replace(/_/g, ' ').trim();
  }
  return '';
};

/** A page as a library recipe, or the reason it is left out. */
export function recipeOf(page) {
  const text = entities(page.text);
  const title = page.title.replace(/^Cookbook:/, '').trim();
  const cats = [...text.matchAll(/\[\[\s*category\s*:\s*([^\]|]+)/gi)].map((m) => m[1].trim().replace(/_/g, ' '));
  const box = summaryOf(text);
  const boxCat = plain(field(box, 'category')).replace(/^category:/i, '');
  const all = [boxCat, ...cats];
  if (!box) return 'not a recipe';
  if (OLD.test(text)) return 'old or unfinished';
  if (UNFIT.test(title) || all.some((c) => UNFIT.test(c))) return 'unfit';
  if (title.length > 60 || /[/:]/.test(title)) return 'title';

  const sections = sectionsOf(text);
  const groups = ingredientsOf(sectionsIn(sections, /^ingredients?$/i));
  const steps = stepsOf(sectionsIn(sections, /^(?:procedures?|directions?|instructions?|method|preparation)$/i));
  if (!groups || !steps) return 'tables or two methods';
  if (groups.some((g) => /^(?:variation|version|option|recipe|method)\b/i.test(g.name))) return 'tables or two methods';
  const lines = groups.flatMap((g) => g.lines);
  if (lines.length < 3 || steps.length < 2 || lines.length > 40 || steps.length > 30) return 'too short or too long';
  if ([...lines, ...steps, ...groups.map((g) => g.name)].some(unread)) return 'unread markup';
  if (lines.some((l) => l.length > 160) || steps.some((s) => s.length > 1500)) return 'not a list';
  if (steps.join(' ').length < 120) return 'too thin';
  if (/unpasteuri[sz]ed|raw milk|\braw (?:chicken|pork|beef|hamburger) (?:is|can be) (?:fine|safe|eaten)/i.test([...lines, ...steps].join(' '))) return 'unfit';
  const parsed = lines.map(parseIngredientLine);
  if (parsed.some((p) => !p.name || p.name.length > 150)) return 'ingredient without a name';
  if (parsed.filter((p) => p.qty !== null).length < parsed.length * 0.6) return 'amounts missing';

  const serves = plain(field(box, 'servings'));
  const makes = plain(field(box, 'yield'));
  const pieces = !/cup|lit|ml|\bg\b|gram|kg|kilo|oz|ounce|quart|pint|gallon|inch|lb|pound|spoon/i.test(makes); // "5 cups" is not five servings
  const base = number(serves) || (/serv|people|person/i.test(makes) || (pieces && number(makes) >= 4) ? number(makes) : 0);
  if (!base || base > 100) return 'servings not stated';

  const foods = parsed.map((p) => p.name.toLowerCase().replace(/\(.*?\)/g, ' ').split(/[,;]/)[0].replace(/\s+/g, ' ').trim()).filter(Boolean);
  const names = lines.join(' \n ').replace(EGGPLANT, 'aubergine');
  const course = COURSES.filter(([, cat]) => all.some((c) => cat.test(c))).map(([k]) => k);
  if (!course.length) course.push(...COURSES.filter(([, , word]) => word?.test(title)).map(([k]) => k));
  if (!course.length || (course.length === 1 && course[0] === 'side' && MAIN_BOX.test(boxCat))) course.push('main');
  if (course.includes('dessert') || course.includes('sauce') || course.includes('drink')) for (const k of ['main', 'side']) if (course.includes(k) && course.length > 1) course.splice(course.indexOf(k), 1);
  if (course.includes('drink') && SPIRIT.test(names)) return 'unfit';
  const links = [...text.slice(0, text.search(/==/)).matchAll(/\[\[\s*cookbook:([^\]|]+)/gi)].map((m) => m[1]).filter((l) => /cuisine/i.test(l));
  const said = taglineOf(sections[0][2].replace(box, ''));
  const places = [title.replace(/french toast|greek yogurt/i, ''), said.match(/^.{0,40}\b(?:is|are) (?:an? |the )?[^.,]{0,60}/)?.[0] ?? '', ...all, ...links, plain(field(box, 'cuisine')), plain(field(box, 'origin'))].filter((c) => c && !/^recipes using/i.test(c));
  const cuisine = CUISINES.filter(([, re]) => places.some((p) => re.test(`${p} `))).map(([k]) => k);

  const [stated, prep] = timeOf(field(box, 'time'));
  const minutes = stated || estimateMinutes(steps);
  if (minutes > 10_080) return 'time';
  const level = number(plain(field(box, 'difficulty')));
  const vegan = all.some((c) => /^vegan recipes/i.test(c));
  const noMeat = !MEAT.test(names) && (vegan || !MEAT.test(title)) && !all.some((c) => MEAT.test(c.replace(/vegetarian|meat ?less/gi, '')));
  const noEgg = !EGG.test(names);
  const tips = sectionsIn(sections, /^(?:notes?|tips|variations)\b/i).flatMap(([, body]) => body.split('\n')).filter((l) => /^\*(?!\*)/.test(l.trim())).map((l) => plain(l.trim().replace(/^\*+\s*/, ''))).filter((l) => l.length > 15 && l.length < 320 && !unread(l) && !/\b(?:I|my|this page|see also|external|wikibook)\b/.test(l)).slice(0, 4);
  return {
    id: Number(page.id),
    title: title.replace(/ (?:I{1,3}|IV|V)$/, ''), // one page per dish is kept
    tagline: said,
    serves: base,
    ...(!number(serves) && !/serv|people|person/i.test(makes) && { makes }),
    minutes,
    prep,
    guessedTime: !stated && minutes > 0,
    level: level >= 1 && level <= 5 ? (level <= 2 ? 1 : level === 3 ? 2 : 3) : 0,
    course: [...new Set(course)],
    cuisine,
    noMeat,
    noEgg,
    foods: [...new Set(foods)],
    photo: photoName(field(box, 'image')) || photoName(sections[0][2].replace(box, '')),
    groups,
    steps,
    tips,
  };
}

/** "Pancakes II" and "Pancakes" are one dish: the fuller page stays. */
export const dishKey = (title) => title.toLowerCase().replace(/\(.*?\)/g, ' ').replace(/\b(?:i{1,3}|iv|v|vi{0,3}|\d+)$/g, '').replace(/\b(?:easy|simple|basic|classic|traditional|homemade|quick|best|the|a|recipe)\b/g, ' ').replace(/[^\p{L}\p{N}\s]/gu, ' ').split(/\s+/).filter(Boolean).map(singularKey).sort().join(' ');
const fullness = (r) => (r.photo ? 3 : 0) + (r.minutes ? 1 : 0) + (r.guessedTime ? 0 : 1) + (r.tagline ? 1 : 0) + Math.min(r.steps.length, 8) / 4 + Math.min(r.tips.length, 2) / 2;

// ---------- pictures ----------

const FREE = /^(?:cc0|cc by(?:-sa)? [\d.]+|cc by(?:-sa)? [\d.]+ \w+|public domain|pd)/i;
/** What Commons says about the pictures, 50 at a time and as slowly as it asks. */
async function lookUp(names, known, file) {
  const todo = names.filter((n) => !(n in known));
  for (let i = 0; i < todo.length; i += 50) {
    const batch = todo.slice(i, i + 50);
    const url = `https://commons.wikimedia.org/w/api.php?${new URLSearchParams({ action: 'query', format: 'json', formatversion: '2', prop: 'imageinfo', iiprop: 'url|size|extmetadata', iiurlwidth: '500', iiextmetadatafilter: 'LicenseShortName|Artist', titles: batch.map((n) => `File:${n}`).join('|') })}`;
    for (;;) {
      const res = await fetch(url, { headers: { 'user-agent': 'recipe-library-builder/1.0' } });
      if (res.status === 429 || res.status >= 500) {
        const wait = Number(res.headers.get('retry-after')) || 30;
        console.error(`Commons asks for ${wait} s`);
        await new Promise((r) => setTimeout(r, (wait + 1) * 1000));
        continue;
      }
      const { query } = await res.json();
      const from = new Map((query.normalized ?? []).map((n) => [n.to, n.from]));
      for (const p of query.pages) {
        const info = p.imageinfo?.[0];
        const name = (from.get(p.title) ?? p.title).replace(/^File:/, '');
        known[name] = info ? { thumb: info.thumburl, width: info.width, height: info.height, licence: info.extmetadata?.LicenseShortName?.value ?? '', by: plain((info.extmetadata?.Artist?.value ?? '').replace(/<[^>]+>/g, ' ')).replace(/\s+/g, ' ').slice(0, 60) } : null;
      }
      writeFileSync(file, JSON.stringify(known));
      break;
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
}

// ---------- all of it ----------

async function* pages(input) {
  let buf = null;
  for await (const line of createInterface({ input, crlfDelay: Infinity })) {
    if (line.includes('<page>')) buf = [];
    buf?.push(line);
    if (buf && line.includes('</page>')) {
      const p = buf.join('\n');
      buf = null;
      const get = (re) => entities(p.match(re)?.[1] ?? '');
      const title = get(/<title>([\s\S]*?)<\/title>/);
      if (title.startsWith('Cookbook:') && !p.includes('<redirect ')) yield { title, id: get(/<id>(\d+)<\/id>/), text: get(/<text[^>]*>([\s\S]*?)<\/text>/) };
    }
  }
}

async function main() {
  const file = process.argv[2];
  if (!file) throw new Error('Usage: bzip2 -dc <dump> | node scripts/build-library.mjs photos.json');
  const best = new Map();
  const left = {};
  for await (const page of pages(process.stdin)) {
    const r = recipeOf(page);
    if (typeof r === 'string') {
      left[r] = (left[r] ?? 0) + 1;
      continue;
    }
    const key = dishKey(r.title) || r.title;
    const was = best.get(key);
    if (was) left['same dish twice'] = (left['same dish twice'] ?? 0) + 1;
    if (!was || fullness(r) > fullness(was)) best.set(key, r);
  }
  const recipes = [...best.values()].sort((a, b) => a.title.localeCompare(b.title, 'en'));

  const known = existsSync(file) ? JSON.parse(readFileSync(file, 'utf8')) : {};
  if (!process.argv.includes('--offline')) await lookUp([...new Set(recipes.map((r) => r.photo).filter(Boolean))], known, file);
  const photos = recipes.map((r) => {
    const p = known[r.photo];
    return p?.thumb && FREE.test(p.licence) && p.width >= 500 && p.width / p.height > 0.6 ? p : null;
  });

  mkdirSync(OUT, { recursive: true });
  for (const f of readdirSync(OUT)) if (f.endsWith('.json')) rmSync(new URL(f, OUT));
  const index = recipes.map((r, i) => [
    r.id, r.title, r.serves, r.minutes, (r.guessedTime ? 1 : 0) + (r.noMeat ? 2 : 0) + (r.noEgg ? 4 : 0), r.level, r.course.join(' '), r.cuisine.join('|'), r.foods.join('|'),
    // Commons thumbnails share one address pattern; only the part that differs is kept.
    photos[i]?.thumb.match(/\/commons\/thumb\/(.+)\/500px-/)?.[1] ?? '',
  ]);
  const shards = Array.from({ length: SHARDS }, () => ({}));
  recipes.forEach((r, i) => {
    const p = photos[i];
    shards[r.id % SHARDS][r.id] = { ...(r.tagline && { tagline: r.tagline }), ...(r.prep && { prep: r.prep }), ...(r.makes && { makes: r.makes }), groups: r.groups.map((g) => [g.name, ...g.lines]), steps: r.steps, ...(r.tips.length && { tips: r.tips }), ...(p && { photo: [r.photo, p.by, p.licence] }) };
  });
  writeFileSync(new URL('index.json', OUT), `[\n${index.map((e) => JSON.stringify(e)).join(',\n')}\n]\n`);
  shards.forEach((s, i) => writeFileSync(new URL(`recipes-${String(i).padStart(2, '0')}.json`, OUT), `{\n${Object.entries(s).map(([id, r]) => `${JSON.stringify(id)}:${JSON.stringify(r)}`).join(',\n')}\n}\n`));
  console.log(`${recipes.length} recipes, ${photos.filter(Boolean).length} with a photo. Left out:`, left);
}

if (import.meta.url === pathToFileURL(process.argv[1] ?? '').href) await main();

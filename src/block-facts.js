import { tr } from './i18n-rtl.js';
import { PROJECT } from './project.config.js';

// Libretto info card (Marketing & Sales / 14_Info-Card) and the SA sheet (13_SA EXL).
// Numbers are copied from those sources, not calculated. Commercial space and parking are labels only.
const L = (ka, en, ru) => ({ ka, en, ru, he: tr('he', en), ar: tr('ar', en) });
const S = (text) => L(text, text, text);
const row = (label, lines) => ({ label, lines });
const group = (title, rows) => ({ title, rows });

const facts = [
  group(L('სართულიანობა', 'Storeys', 'Этажность'), [
    row(L('მიწისქვეშა', 'Below ground', 'Подземных'), [S('2')]),
    row(L('მიწის ზედა', 'Above ground', 'Надземных'), [S('15')]),
    row(L('შენობის კონსტრუქციული სიმაღლე', 'Structural height', 'Конструктивная высота'), [L('56 მ', '56 m', '56 м')]),
  ]),
  group(L('ფუნქციები', 'Uses', 'Назначение'), [
    row(L('პარკინგი, -2 და -1 სართული', 'Parking, floors -2 and -1', 'Парковка, этажи -2 и -1'), [
      L('25 ადგილი', '25 spaces', '25 мест'),
      L('მხოლოდ წარწერა, ფასი არ არის', 'Label only, no price', 'Только подпись, без цены'),
    ]),
    row(L('კომერციული, მიწისპირა სართული', 'Commercial, ground floor', 'Коммерция, первый этаж'), [
      L('605.1 მ²', '605.1 m²', '605,1 м²'),
      L('მხოლოდ წარწერა, ფასი არ არის', 'Label only, no price', 'Только подпись, без цены'),
    ]),
    row(L('საცხოვრებელი', 'Residential', 'Жильё'), [
      L('სართულები 2–15', 'Floors 2–15', 'Этажи 2–15'),
      L('94 ბინა', '94 apartments', '94 квартиры'),
      L('ტიპიურ სართულზე 7 ბინა: 1 სტუდიო, 5 ერთსაძინებლიანი, 1 ორსაძინებლიანი', '7 apartments on a typical floor: 1 studio, 5 one-bedroom, 1 two-bedroom', '7 квартир на типовом этаже: 1 студия, 5 с одной спальней, 1 с двумя спальнями'),
    ]),
    row(L('ჭერის სიმაღლე', 'Ceiling height', 'Высота потолка'), [L('3,0 მ', '3.0 m', '3,0 м')]),
  ]),
  group(L('ინფრასტრუქტურა', 'Amenities', 'Инфраструктура'), [
    row(L('ლიფტები', 'Lifts', 'Лифты'), [S('2')]),
    row(L('კიბის უჯრედი', 'Stair cores', 'Лестничные клетки'), [S('2')]),
    row(L('ლობი', 'Lobby', 'Лобби'), [L('28 მ²', '28 m²', '28 м²')]),
  ]),
  group(L('ფასადი', 'Facade', 'Фасад'), [
    row(L('პედესტალი', 'Pedestal', 'Цоколь'), [L('კერამიკული ფილის ვენტილირებადი ფასადი და მინაბლოკი', 'Ventilated ceramic tile facade and glass block', 'Вентилируемый фасад из керамической плитки и стеклоблок')]),
    row(L('საცხოვრებელი ნაწილი', 'Residential part', 'Жилая часть'), [
      L('კერამიკის ვენტილირებადი ფასადი, დეკორატიული ლესვა, ალუმინის კარ-ფანჯარა', 'Ventilated ceramic facade, decorative render, aluminium doors and windows', 'Вентилируемый керамический фасад, декоративная штукатурка, алюминиевые окна и двери'),
    ]),
  ]),
  group(L('მდებარეობა', 'Location', 'Расположение'), [
    row(L('მისამართი', 'Address', 'Адрес'), [L('ზ. ფალიაშვილის ქ. N11', 'Z. Paliashvili Str. N11', 'ул. З. Палиашвили N11')]),
    row(L('საკადასტრო კოდი', 'Cadastral code', 'Кадастровый код'), [S('01.14.11.009.023')]),
    row(L('ავტობუსის გაჩერება', 'Bus stop', 'Автобусная остановка'), [L('3 წუთი', '3 minutes', '3 минуты')]),
    row(L('რუკა', 'Map', 'Карта'), [{ ...S(PROJECT.map.google), href: PROJECT.map.google }]),
  ]),
];

export const BLOCK_FACT_IDS = ['LB'];
export const BLOCK_FACTS = { LB: facts };

export function factLine(line, lang) {
  if (!line) return '';
  return line[lang] || line.en || line.ka || '';
}

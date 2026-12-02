import { PROJECT } from './project.config.js';

// Gardani info card and brochure. Numbers are copied from those sources, not calculated.
// Office (floor 4) and the semi-ground commercial space are labels only.
const L = (ka, en, ru) => ({ ka, en, ru });
const S = (text) => L(text, text, text);
const row = (label, lines) => ({ label, lines });
const group = (title, rows) => ({ title, rows });

const facts = [
  group(L('სართულიანობა', 'Storeys', 'Этажность'), [
    row(L('მიწისქვეშა', 'Below ground', 'Подземных'), [S('2')]),
    row(L('მიწის ზედა', 'Above ground', 'Надземных'), [S('37')]),
    row(L('შენობის კონსტრუქციული სიმაღლე', 'Structural height', 'Конструктивная высота'), [L('135 მ', '135 m', '135 м')]),
  ]),
  group(L('ფუნქციები', 'Uses', 'Назначение'), [
    row(L('კომერციული, ნახევარსართული', 'Commercial, semi-ground', 'Коммерция, полуэтаж'), [
      L('2 758 მ²', '2,758 m²', '2 758 м²'),
      L('სუპერმარკეტი, კაფე, აფთიაქი', 'Supermarket, café, pharmacy', 'Супермаркет, кафе, аптека'),
      L('მხოლოდ წარწერა, ფასი არ არის', 'Label only, no price', 'Только подпись, без цены'),
    ]),
    row(L('ოფისი, სართული 4', 'Office, floor 4', 'Офис, этаж 4'), [
      L('1 115 მ²', '1,115 m²', '1 115 м²'),
      L('მხოლოდ წარწერა, ფასი არ არის', 'Label only, no price', 'Только подпись, без цены'),
    ]),
    row(L('საცხოვრებელი', 'Residential', 'Жильё'), [
      L('სართულები 5–37', 'Floors 5–37', 'Этажи 5–37'),
      L('495 ბინა', '495 apartments', '495 квартир'),
      L('სართულზე 15 ბინა: 2 სტუდიო, 12 ერთსაძინებლიანი, 1 ორსაძინებლიანი', '15 apartments on a floor: 2 studios, 12 one-bedroom, 1 two-bedroom', '15 квартир на этаже: 2 студии, 12 однокомнатных, 1 двухкомнатная'),
    ]),
    row(L('ჭერის სიმაღლე', 'Ceiling height', 'Высота потолка'), [L('2,95 მ', '2.95 m', '2,95 м')]),
    row(L('სართულის ბიჯი', 'Floor to floor', 'Шаг этажа'), [L('3,30 მ, მე-5 სართული +12,55 მ', '3.30 m, floor 5 at +12.55 m', '3,30 м, 5 этаж на +12,55 м')]),
  ]),
  group(L('ინფრასტრუქტურა', 'Amenities', 'Инфраструктура'), [
    row(L('ლიფტები', 'Lifts', 'Лифты'), [S('4')]),
    row(L('კიბის უჯრედი', 'Stair cores', 'Лестничные клетки'), [S('2')]),
    row(L('ლობი', 'Lobby', 'Лобби'), [L('173 მ²', '173 m²', '173 м²')]),
    row(L('ეზო', 'Courtyard', 'Двор'), [L('600 მ², საბავშვო სივრცით', '600 m², with a children’s area', '600 м², с детской зоной')]),
    row(L('პადელის კორტი', 'Padel court', 'Корт для падела'), [L('1, ტერასაზე', '1, on the terrace', '1, на террасе')]),
  ]),
  group(L('ფასადი', 'Facade', 'Фасад'), [
    row(L('პედესტალი', 'Pedestal', 'Цоколь'), [L('ალუმინის კომპოზიტური პანელი', 'Aluminium composite panels', 'Алюминиевые композитные панели')]),
    row(L('საცხოვრებელი ნაწილი', 'Residential part', 'Жилая часть'), [
      L('ფიბროცემენტის კომპოზიტური პანელები, ალუმინის ფანჯრები და ალუმინის კომპოზიტური პანელი', 'Fibre-cement composite panels, aluminium windows and aluminium composite panels', 'Фиброцементные композитные панели, алюминиевые окна и алюминиевые композитные панели'),
    ]),
  ]),
  group(L('მდებარეობა', 'Location', 'Расположение'), [
    row(L('მისამართი', 'Address', 'Адрес'), [L('ალექსი გობრონიძის ქ. N6', 'Aleksi Gobronidze Str. N6', 'ул. Алекси Гобронидзе N6')]),
    row(L('მეტრო „ახმეტელის თეატრი“', 'Akhmeteli Theatre metro', 'Метро «Ахметелис театри»'), [L('7 წუთი', '7 minutes', '7 минут')]),
    row(L('ავტობუსის გაჩერება', 'Bus stop', 'Автобусная остановка'), [L('1 წუთი', '1 minute', '1 минута')]),
    row(L('დასრულება', 'Completion', 'Завершение'), [L('2029 წლის დეკემბერი', 'December 2029', 'Декабрь 2029')]),
    row(L('ჩაბარების კონდიცია', 'Handover', 'Состояние передачи'), [L('მწვანე კარკასი', 'Green frame', 'Зелёный каркас')]),
    row(L('რუკა', 'Map', 'Карта'), [{ ...S(PROJECT.map.google), href: PROJECT.map.google }]),
  ]),
];

export const BLOCK_FACT_IDS = ['GD'];
export const BLOCK_FACTS = { GD: facts };

export function factLine(line, lang) {
  if (!line) return '';
  return line[lang] || line.en || line.ka || '';
}

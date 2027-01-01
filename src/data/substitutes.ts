// What to use when an ingredient is missing. Answers common questions at once, offline, without the AI's daily allowance.
// `how` says the amount against the original, then what changes. Names an allergen when the swap brings one in.
export interface Substitute {
  use: string;
  how: string;
}
interface Entry {
  names: string[]; // written forms, singular; the longest name found in the question wins
  swaps: Substitute[];
}

export const SUBSTITUTES: Entry[] = [
  { names: ['cream', 'fresh cream', 'heavy cream', 'malai', 'cooking cream'], swaps: [
    { use: 'coconut milk', how: 'the same amount. Dairy-free, with a light coconut taste.' },
    { use: 'cashew paste', how: 'half the amount, thinned with water. Rich and mild. Contains nuts.' },
    { use: 'milk with butter', how: '¾ cup milk and ¼ cup melted butter for 1 cup cream. It won’t whip.' },
  ] },
  { names: ['milk', 'whole milk', 'doodh'], swaps: [
    { use: 'oat milk', how: 'the same amount. Dairy-free and mild.' },
    { use: 'soy milk', how: 'the same amount. Good in baking. Contains soy.' },
  ] },
  { names: ['buttermilk', 'chaas'], swaps: [
    { use: 'milk with lemon juice', how: '1 tbsp lemon juice in 1 cup milk; wait 5 minutes.' },
    { use: 'thinned curd', how: '¾ cup curd and ¼ cup water for 1 cup.' },
  ] },
  { names: ['yogurt', 'yoghurt', 'curd', 'dahi'], swaps: [
    { use: 'coconut yogurt', how: 'the same amount. Dairy-free.' },
    { use: 'lemon juice', how: '1 tbsp for ½ cup curd in a marinade; add a little oil. Less creamy.' },
  ] },
  { names: ['butter', 'unsalted butter'], swaps: [
    { use: 'oil', how: '¾ of the amount. Dairy-free. Not for recipes that beat butter with sugar.' },
    { use: 'ghee', how: '¾ of the amount. Deeper taste, still dairy.' },
  ] },
  { names: ['ghee', 'clarified butter'], swaps: [
    { use: 'butter', how: 'a little more, on a lower flame because it burns sooner.' },
    { use: 'oil', how: 'the same amount. Dairy-free, plainer taste.' },
  ] },
  { names: ['paneer', 'cottage cheese'], swaps: [
    { use: 'firm tofu', how: 'the same amount, pressed dry first. Dairy-free. Contains soy.' },
    { use: 'halloumi', how: 'the same amount; cut the salt. Still dairy.' },
    { use: 'boiled potato', how: 'the same amount, in cubes, added near the end.' },
  ] },
  { names: ['egg', 'anda'], swaps: [
    { use: 'curd', how: '¼ cup for each egg in cakes. Contains dairy.' },
    { use: 'flaxseed and water', how: '1 tbsp ground flaxseed in 3 tbsp water for each egg; wait 10 minutes. Vegan.' },
    { use: 'mashed banana', how: '¼ cup for each egg in sweet baking. Tastes of banana.' },
  ] },
  { names: ['chicken', 'chicken breast', 'chicken thigh'], swaps: [
    { use: 'paneer', how: 'the same weight; add it for the last 5 minutes. Vegetarian, contains dairy.' },
    { use: 'chickpeas', how: '2 cups cooked for 500 g chicken. Vegan.' },
    { use: 'soya chunks', how: '100 g dry for 500 g chicken, soaked and squeezed. Vegan, contains soy.' },
  ] },
  { names: ['mutton', 'lamb', 'goat'], swaps: [
    { use: 'chicken thigh', how: 'the same weight; cook it for about half the time.' },
    { use: 'jackfruit', how: 'the same weight of young jackfruit; about 30 minutes. Vegan.' },
  ] },
  { names: ['onion', 'pyaz', 'pyaaz', 'shallot'], swaps: [
    { use: 'cabbage', how: 'the same amount, finely chopped and well browned. For cooking without onion.' },
    { use: 'asafoetida', how: 'a pinch in hot oil for the savoury taste, without the bulk. Many brands contain wheat.' },
  ] },
  { names: ['garlic', 'garlic clove', 'lahsun'], swaps: [
    { use: 'garlic powder', how: '⅛ tsp for each clove.' },
    { use: 'asafoetida', how: 'a pinch in hot oil. For cooking without garlic. Many brands contain wheat.' },
  ] },
  { names: ['ginger', 'adrak'], swaps: [
    { use: 'dry ginger powder', how: '¼ tsp for 1 tbsp fresh.' },
  ] },
  { names: ['ginger garlic paste', 'ginger-garlic paste'], swaps: [
    { use: 'fresh ginger and garlic', how: '1½ tsp of each, grated, for 1 tbsp paste.' },
  ] },
  { names: ['tomato', 'tamatar'], swaps: [
    { use: 'tomato puree', how: '¼ cup for each medium tomato.' },
    { use: 'curd', how: '2 tbsp for each tomato, for the sourness; stir it in on low flame. Contains dairy.' },
  ] },
  { names: ['lemon juice', 'lemon', 'lime', 'lime juice', 'nimbu'], swaps: [
    { use: 'vinegar', how: 'half the amount, then taste.' },
    { use: 'dry mango powder', how: '½ tsp for 1 tbsp juice in curries.' },
  ] },
  { names: ['tamarind', 'imli'], swaps: [
    { use: 'lemon juice with jaggery', how: '1 tbsp juice and ½ tsp jaggery for 1 tbsp tamarind paste.' },
  ] },
  { names: ['amchur', 'dry mango powder', 'mango powder'], swaps: [
    { use: 'lemon juice', how: '1 tbsp for ½ tsp, added off the heat.' },
  ] },
  { names: ['green chilli', 'green chili', 'chilli', 'chili', 'hari mirch'], swaps: [
    { use: 'red chilli powder', how: '¼ tsp for each green chilli.' },
    { use: 'black pepper', how: '½ tsp for each chilli. Milder.' },
  ] },
  { names: ['red chilli powder', 'red chili powder', 'chilli powder', 'chili powder', 'cayenne'], swaps: [
    { use: 'paprika', how: 'the same amount. Same colour, hardly any heat.' },
    { use: 'black pepper', how: 'half the amount. A different, sharper heat.' },
  ] },
  { names: ['garam masala', 'chicken masala'], swaps: [
    { use: 'cumin, coriander and cinnamon', how: '½ tsp cumin, ½ tsp coriander powder and a pinch of cinnamon for 1 tsp.' },
  ] },
  { names: ['cumin', 'jeera'], swaps: [
    { use: 'coriander powder', how: 'the same amount. Milder.' },
    { use: 'caraway seeds', how: 'half the amount.' },
  ] },
  { names: ['kasuri methi', 'fenugreek', 'fenugreek leaf', 'methi'], swaps: [
    { use: 'celery leaves', how: 'the same amount, chopped. Bitter and green. Contains celery.' },
  ] },
  { names: ['curry leaf', 'curry leaves', 'kadi patta'], swaps: [
    { use: 'bay leaf with lime zest', how: '1 bay leaf and a little zest for 8 to 10 leaves.' },
  ] },
  { names: ['coriander leaf', 'coriander leaves', 'fresh coriander', 'cilantro', 'dhania'], swaps: [
    { use: 'parsley with lemon', how: 'the same amount and a squeeze of lemon.' },
    { use: 'mint', how: 'half the amount.' },
  ] },
  { names: ['coconut milk'], swaps: [
    { use: 'cream with water', how: 'half cream, half water. Contains dairy.' },
    { use: 'cashew paste', how: '¼ cup blended with ¾ cup water for 1 cup. Contains nuts.' },
  ] },
  { names: ['cashew', 'kaju', 'cashew paste'], swaps: [
    { use: 'melon seeds', how: 'the same amount, soaked and ground. Nut-free.' },
    { use: 'cream', how: '2 tbsp for 10 cashews. Nut-free, contains dairy.' },
  ] },
  { names: ['cornflour', 'corn flour', 'cornstarch', 'corn starch'], swaps: [
    { use: 'plain flour', how: 'twice the amount; cook it 2 minutes longer. Contains gluten.' },
    { use: 'rice flour', how: 'twice the amount. Gluten-free.' },
  ] },
  { names: ['maida', 'all purpose flour', 'plain flour', 'flour'], swaps: [
    { use: 'whole wheat flour', how: 'the same amount with 1 to 2 tbsp more liquid. Heavier. Contains gluten.' },
    { use: 'oat flour', how: 'the same weight, for pancakes and cookies, not bread. Check the label if you need gluten-free.' },
  ] },
  { names: ['breadcrumb', 'bread crumbs'], swaps: [
    { use: 'crushed cornflakes', how: 'the same amount. Crunchier. Check the label for gluten.' },
    { use: 'semolina', how: 'half the amount, for coating. Contains gluten.' },
  ] },
  { names: ['baking powder'], swaps: [
    { use: 'baking soda with lemon juice', how: '¼ tsp soda and ½ tsp juice for 1 tsp powder. Bake at once.' },
  ] },
  { names: ['baking soda', 'soda bicarb'], swaps: [
    { use: 'baking powder', how: 'three times the amount, and a little less salt.' },
  ] },
  { names: ['sugar', 'white sugar', 'caster sugar'], swaps: [
    { use: 'jaggery', how: 'the same amount, grated. Darker, tastes of caramel.' },
    { use: 'honey', how: '¾ of the amount, and a little less liquid. Not for babies under one.' },
  ] },
  { names: ['honey'], swaps: [
    { use: 'maple syrup', how: 'the same amount. Vegan.' },
    { use: 'sugar', how: '1¼ cups and ¼ cup water for 1 cup.' },
  ] },
  { names: ['soy sauce', 'soya sauce'], swaps: [
    { use: 'tamari', how: 'the same amount. Usually gluten-free. Contains soy.' },
    { use: 'coconut aminos', how: 'the same amount and a pinch of salt. Soy-free.' },
  ] },
  { names: ['vinegar', 'white vinegar'], swaps: [
    { use: 'lemon juice', how: 'twice the amount.' },
  ] },
  { names: ['wine', 'white wine', 'red wine'], swaps: [
    { use: 'stock with a splash of vinegar', how: 'the same amount of stock and 1 tsp vinegar for each ½ cup.' },
  ] },
  { names: ['cheese', 'cheddar', 'mozzarella'], swaps: [
    { use: 'paneer', how: 'the same amount, grated. Mild; it won’t melt. Contains dairy.' },
    { use: 'nutritional yeast', how: '2 tbsp for ½ cup, for the taste. Vegan.' },
  ] },
];

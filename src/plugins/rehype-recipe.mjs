import { markQuantities } from './quantities.mjs';

// Shapes a rendered recipe for cooking from:
// - wraps the text before the first h2 in <div class="intro">, and each h2 and
//   what follows in <section class="part part-<name>">, so the page can lay
//   Ingredients beside Method on wide screens (the two share a div.cook);
// - treats a paragraph that is only bold text, inside Ingredients, as a group
//   heading (the same as ### in the beef sandwich recipe);
// - gives each ingredient a checkbox. It works without JavaScript; a script
//   remembers ticks per recipe;
// - marks the amounts in each ingredient so a script can scale them to a
//   different number of servings (see quantities.mjs).

const textOf = (node) =>
  node.type === 'text' ? node.value : (node.children ?? []).map(textOf).join('');

const slugify = (s) =>
  s.toLowerCase().normalize('NFKD').replace(/[^\w\s-]/g, '').trim().replace(/[\s_]+/g, '-') || 'part';

const el = (tagName, properties, children) => ({ type: 'element', tagName, properties, children });

function isBoldOnly(node) {
  if (node.type !== 'element' || node.tagName !== 'p') return false;
  const kids = node.children.filter((c) => !(c.type === 'text' && !c.value.trim()));
  return kids.length === 1 && kids[0].type === 'element' && kids[0].tagName === 'strong';
}

function shapeIngredients(children) {
  let n = 0;
  return children.map((node) => {
    if (isBoldOnly(node)) {
      return el('h3', { className: ['group'] }, node.children.find((c) => c.type === 'element').children);
    }
    if (node.type === 'element' && node.tagName === 'h3') {
      node.properties = { ...node.properties, className: ['group'] };
      return node;
    }
    if (node.type === 'element' && node.tagName === 'ul') {
      node.properties = { ...node.properties, className: ['ingredients'] };
      node.children = node.children.map((li) => {
        if (li.type !== 'element' || li.tagName !== 'li') return li;
        const id = `ing-${++n}`;
        const content = li.children.flatMap((c) =>
          c.type === 'element' && c.tagName === 'p' ? c.children : [c],
        );
        li.children = [
          el('input', { type: 'checkbox', id, className: ['tick'], dataKey: textOf(li).trim() }, []),
          el('label', { htmlFor: id }, markQuantities(content)),
        ];
        return li;
      });
    }
    return node;
  });
}

export default function rehypeRecipe() {
  return (tree) => {
    const intro = [];
    const parts = [];
    for (const node of tree.children) {
      if (node.type === 'element' && node.tagName === 'h2') {
        parts.push({ name: slugify(textOf(node)), heading: node, children: [] });
      } else if (parts.length) {
        parts[parts.length - 1].children.push(node);
      } else {
        intro.push(node);
      }
    }
    const out = [];
    if (intro.some((n) => n.type !== 'text' || n.value.trim())) {
      out.push(el('div', { className: ['intro'] }, intro));
    }
    const sections = parts.map((p) => {
      const body = p.name === 'ingredients' ? shapeIngredients(p.children) : p.children;
      return el('section', { className: ['part', `part-${p.name}`], dataPart: p.name }, [p.heading, ...body]);
    });
    // Ingredients followed by Method share a wrapper, so on wide screens the
    // ingredients can stay in view beside the method and stop where it ends.
    for (let i = 0; i < sections.length; i++) {
      if (parts[i].name === 'ingredients' && parts[i + 1]?.name === 'method') {
        out.push(el('div', { className: ['cook'] }, [sections[i], sections[i + 1]]));
        i++;
      } else {
        out.push(sections[i]);
      }
    }
    tree.children = out;
  };
}

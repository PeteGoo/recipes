// Turns Obsidian syntax into ordinary Markdown nodes:
//   [[slug|Label]]     -> a link to /slug/   (the build fails if slug is unknown)
//   ![[file.jpg|alt]]  -> an image, so Astro optimises it like ![alt](file.jpg)
// The sync already normalises both, so this is a safety net as much as a feature.
import fs from 'node:fs';
import path from 'node:path';
import { visit, SKIP } from 'unist-util-visit';

const CONTENT = path.resolve('src/content/recipes');
const PATTERN = /(!?)\[\[([^\]|\n]+)(?:\|([^\]\n]*))?\]\]/g;

function knownSlugs() {
  return new Set(
    fs.existsSync(CONTENT)
      ? fs.readdirSync(CONTENT).filter((f) => f.endsWith('.md')).map((f) => f.slice(0, -3))
      : [],
  );
}

export default function remarkObsidian() {
  return (tree, file) => {
    const slugs = knownSlugs();
    visit(tree, 'text', (node, index, parent) => {
      if (!parent || index === undefined || !node.value.includes('[[')) return;
      const out = [];
      let last = 0;
      for (const m of node.value.matchAll(PATTERN)) {
        const [whole, bang, rawTarget, label] = m;
        if (m.index > last) out.push({ type: 'text', value: node.value.slice(last, m.index) });
        const target = rawTarget.trim();
        if (bang) {
          const alt = label && !/^\d+(x\d+)?$/.test(label.trim()) ? label.trim() : '';
          out.push({ type: 'image', url: target.startsWith('.') ? target : `./${target}`, alt });
        } else {
          const slug = target.replace(/\.md$/, '').replace(/^.*\//, '');
          if (!slugs.has(slug)) {
            file.fail(`Link to unknown recipe [[${target}]]`, node);
          }
          out.push({
            type: 'link',
            url: `/${slug}/`,
            children: [{ type: 'text', value: (label || slug).trim() }],
          });
        }
        last = m.index + whole.length;
      }
      if (!out.length) return;
      if (last < node.value.length) out.push({ type: 'text', value: node.value.slice(last) });
      parent.children.splice(index, 1, ...out);
      return [SKIP, index + out.length];
    });
  };
}

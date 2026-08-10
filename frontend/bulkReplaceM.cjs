const fs = require('fs');
const path = require('path');

function walk(dir) {
  let results = [];
  const list = fs.readdirSync(dir);
  list.forEach((file) => {
    file = path.join(dir, file);
    const stat = fs.statSync(file);
    if (stat && stat.isDirectory()) {
      results = results.concat(walk(file));
    } else {
      if (file.endsWith('.jsx') || file.endsWith('.js')) {
        results.push(file);
      }
    }
  });
  return results;
}

const files = walk(path.join(__dirname, 'src'));

files.forEach(file => {
  let content = fs.readFileSync(file, 'utf8');
  let changed = false;

  if (content.includes("import { motion } from 'framer-motion'")) {
    content = content.replace(/import { motion } from 'framer-motion'/g, "import { m } from 'framer-motion'");
    changed = true;
  }
  if (content.includes("import { motion, AnimatePresence } from 'framer-motion'")) {
    content = content.replace(/import { motion, AnimatePresence } from 'framer-motion'/g, "import { m, AnimatePresence } from 'framer-motion'");
    changed = true;
  }
  if (content.includes("import { motion, useMotionValue")) {
    content = content.replace(/import { motion, /g, "import { m, ");
    changed = true;
  }
  
  if (content.includes("<motion.")) {
    content = content.replace(/<motion\./g, "<m.");
    changed = true;
  }
  
  if (content.includes("</motion.")) {
    content = content.replace(/<\/motion\./g, "<\/m.");
    changed = true;
  }

  if (changed) {
    fs.writeFileSync(file, content, 'utf8');
    console.log('Updated:', file);
  }
});

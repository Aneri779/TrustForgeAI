const fs = require('fs');
const path = require('path');

const targetDirs = [
  'd:\\TrustForgeAI_Project\\frontend\\src\\pages\\dashboard\\apk',
  'd:\\TrustForgeAI_Project\\frontend\\src\\pages\\dashboard\\banking',
  'd:\\TrustForgeAI_Project\\frontend\\src\\pages\\dashboard\\deepfake',
  'd:\\TrustForgeAI_Project\\frontend\\src\\pages\\dashboard\\recruitment',
  'd:\\TrustForgeAI_Project\\frontend\\src\\pages\\dashboard\\romance',
  'd:\\TrustForgeAI_Project\\frontend\\src\\pages\\dashboard\\voice'
];

function processFile(filePath) {
  let content = fs.readFileSync(filePath, 'utf8');
  let original = content;

  // Replace imports
  content = content.replace(/import\s+\{\s*([^}]*?)(,\s*AnimatePresence\s*)?\}\s+from\s+['"]framer-motion['"];/g, (match, p1) => {
    if (match.includes('m,')) return match;
    return match.replace('motion', 'm');
  });
  if (content.match(/import\s*\{\s*motion\s*\}\s*from\s*['"]framer-motion['"]/)) {
      content = content.replace(/import\s*\{\s*motion\s*\}\s*from\s*['"]framer-motion['"]/, "import { m } from 'framer-motion'");
  }

  // Replace components
  content = content.replace(/<motion\./g, '<m.');
  content = content.replace(/<\/motion\./g, '</m.');

  if (content !== original) {
    fs.writeFileSync(filePath, content, 'utf8');
    console.log(`Updated: ${filePath}`);
  }
}

targetDirs.forEach(dir => {
  if (fs.existsSync(dir)) {
    const files = fs.readdirSync(dir);
    files.forEach(file => {
      if (file.endsWith('.jsx')) {
        processFile(path.join(dir, file));
      }
    });
  }
});

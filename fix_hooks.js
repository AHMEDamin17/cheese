const fs = require('fs');
let content = fs.readFileSync('frontend/src/pages/ImageDescription.tsx', 'utf-8');

content = content.replace('useColorModeValue,', 'useColorModeValue,\n  useColorMode,');

const hookString = `
  const { colorMode } = useColorMode();
  const cv = (light, dark) => colorMode === 'light' ? light : dark;
`;
content = content.replace('const cardBg = useColorModeValue(', hookString + '\n  const cardBg = cv(');

content = content.replace(/useColorModeValue\(/g, 'cv(');

fs.writeFileSync('frontend/src/pages/ImageDescription.tsx', content);
console.log('Fixed hooks!');

import bpLogo from '../assets/blueprint-logo.svg';
import canucksLogo from '../assets/canucks-logo.png';
import dwLogo from '../assets/dwave-logo.jpeg';
import matchstickLogo from '../assets/matchstick-logo.jpeg';
import corticoLogo from '../assets/cortico-logo.jpeg';

// Ordered current roles first, then by most recent end date.
const experiences = [
  {
    logo: corticoLogo,
    company: 'Cortico Health',
    location: 'Vancouver, BC',
    title: 'Software Developer',
    time: 'Jan 2026 - Present',
    summary: 'Telehealth video, a phone dialer for clinicians, and automated referral faxes.',
    current: true,
    stack: ['WebRTC', 'React Native', 'Expo', 'Telnyx', 'Django', 'EMR', 'Product'],
    bullets: [
      'Returned to Cortico as a full-time Software Developer after an 8-month internship',
      'Own reliability of WebRTC telehealth video carrying hundreds of thousands of patient visits a year, fixing connection failures so patients who drop rejoin their visit instantly',
      "Led Cortico's browser and mobile phone dialer from concept to launch with cross-functional stakeholders including physicians, building it on Telnyx WebRTC and React Native so clinicians can call patients securely from anywhere",
      'Automated GP referral faxes across 6 EMRs for 10K+ referrals a year, taking manual faxing and charting off clinic staff, and still growing as more clinics adopt it',
      'Onboard and mentor new interns and full-time developers through the codebase, dev environment and product',
    ],
  },
  {
    logo: bpLogo,
    company: 'SFU Blueprint',
    location: 'Burnaby, BC',
    title: 'Software Developer',
    time: 'Feb 2024 - Apr 2026',
    summary: 'An AI chatbot and admin portal for MOSAIC.',
    stack: ['React', 'Flask', 'Neo4j', 'OpenAI', 'Docker'],
    bullets: [
      'Built an AI chatbot for MOSAIC (RAG + OpenAI) and a full-stack admin portal with React/Tailwind/Firebase',
      'Designed REST APIs with Flask + Neo4j for real-time data sync',
      'Set up a CI/CD pipeline with GitHub Actions, Docker, Render, and Vercel',
    ],
  },
  {
    logo: matchstickLogo,
    company: 'Matchstick Coffee Roasters',
    location: 'Vancouver, BC',
    title: 'Coffee Engineer (Barista)',
    time: 'May 2025 - Mar 2026',
    summary: 'Espresso drinks in a busy cafe.',
    stack: ['Espresso', 'Latte art', 'Hospitality'],
    bullets: [
      'Crafted espresso and non-espresso beverages in high-volume cafe service',
      'Enhanced customer experience through quality, speed, and hospitality',
    ],
  },
  {
    logo: canucksLogo,
    company: 'Canucks Sports and Entertainment',
    location: 'Vancouver, BC',
    title: 'Data Analyst',
    time: 'Sep 2024 - Apr 2025',
    summary: 'Survey automation, dashboards, and a lot of data requests.',
    stack: ['Python', 'pandas', 'SQL', 'Power BI', 'Data Visualization', 'Classification', 'Hugging Face', 'ETL Pipelines', 'Microsoft Fabric'],
    bullets: [
      'Automated post-game survey reporting (95% faster) and built an NLP pipeline with Hugging Face DistilBERT to classify 10,000+ fan survey responses',
      'Delivered Power BI dashboards and visualized insights',
      'Fulfilled 100+ data requests across marketing, sales, and corporate partnerships using SQL and pandas',
      'Built Microsoft Fabric ETL pipelines with Python + various APIs for streamlined data analysis tasks',
    ],
  },
  {
    logo: dwLogo,
    company: 'D-Wave Quantum',
    location: 'Burnaby, BC',
    title: 'Business Analyst',
    time: 'Sep 2022 - Dec 2022',
    summary: 'Salesforce testing, stakeholder training, and Power BI dashboards.',
    stack: ['Salesforce', 'Postman', 'Power BI'],
    bullets: [
      'Led Salesforce UAT using Postman and delivered stakeholder training',
      'Built and presented Power BI dashboards during product sprint meetings',
      'Standardized the project intake process with a new project charter template',
    ],
  },
];

export default experiences;

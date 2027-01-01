/* ============================================================
   EVERYTHING YOU MIGHT WANT TO CHANGE IS IN THIS FILE.
   Steps 1 to 3 are the usual edits: photos, links and resume.
   Step 4 is the text of the page.
   ============================================================ */

/* ---------- 1. PHOTOS ----------
   Put picture files in the folder  assets/images/  and type only the file name here.
     []                     dashed placeholder box
     ['a.jpg']              one photo
     ['a.jpg', 'b.jpg']     several photos, shown in this order
     false                  no photo and no box
   Names must match exactly, including capital letters. */
const PHOTOS = {
  me: [] /* welcome card */,
  about: [] /* About me panel */,

  foreverDrawer: [],
  tarangini: [],
  booksForAll: [],
  docMind: [],

  gradientLab: [],
  neuroViz: [],
  loanApproval: false,
  movieRecommendation: false,
  colourClassifier: false,

  aceHack: [],
  nptel: [],
  droneCourse: [],
  design: [],
  /* gallery: six boxes; more appear if you add more photos */
  gallery: [],
};

/* ---------- 2. LINKS ----------
   Replace the address between the quotes.
   For a project, each link is ['Button text', 'address'].
   Add another pair to get another button. */
const GH = 'https://github.com/DivyanshiGupta0210/';
const EMAIL = 'divyanshigupta0210@gmail.com';
const LINKEDIN = 'https://www.linkedin.com/in/divyanshi-gupta-b89389326/';
const GITHUB = 'https://github.com/DivyanshiGupta0210';
const BRANDING = 'https://divination-branding-portfolio.vercel.app/';

const LINKS = {
  /* add ['Live', 'https://...'] in front when you have it */
  foreverDrawer: [['GitHub', GH + 'forever-drawer']],
  tarangini: [
    ['Demo', 'https://www.youtube.com/watch?v=6PdV1mVhfIk'],
    ['Devfolio', 'https://devfolio.co/projects/tarangini-3a71'],
    ['GitHub', GH + 'Taranginiapp'],
  ],
  booksForAll: [
    ['Live', 'https://books-for-all-gamma.vercel.app/'],
    ['GitHub', GH + 'books-for-all'],
  ],
  docMind: [['GitHub', GH + 'docmind-qna']],
  gradientLab: [
    ['Live', 'https://gradient-lab-tau.vercel.app/'],
    ['GitHub', GH + 'gradient-lab'],
  ],
  neuroViz: [
    ['Live', 'https://neuroviz-neural-network-visualizer.vercel.app/'],
    ['GitHub', GH + 'neuroviz-neural-network-visualizer'],
  ],
  loanApproval: [['GitHub', GH + 'new-logistic-regression-loan-approval-model']],
  movieRecommendation: [['GitHub', GH + 'movie-recommendation-svm']],
  colourClassifier: [['GitHub', GH + 'knn-color-selector']],
};

/* ---------- 3. RESUME ----------
   Save your PDF as  assets/resume.pdf  and change false to true. */
const RESUME = { show: false, file: 'assets/resume.pdf' };

/* ---------- 4. TEXT ---------- */
/* turns a PHOTOS entry into what the page needs (nothing to edit here) */
const photo = (key) => ({
  hasImage: PHOTOS[key] !== false,
  images: (PHOTOS[key] || []).map((file) => 'assets/images/' + file),
});

const CONFIG = {
  name: 'Divyanshi Gupta',
  intro: 'B.Tech CSE (Data Science) student who builds full-stack and ML projects, and designs them too.',
  hasResume: RESUME.show,
  resume: RESUME.file,
  branding: BRANDING,
  links: [
    ['Email', 'mailto:' + EMAIL],
    ['LinkedIn', LINKEDIN],
    ['GitHub', GITHUB],
  ],
  profile: photo('me'),
  quick: [
    'B.Tech CSE (Data Science), RGPV Bhopal, 2024–2028.',
    'Built Forever Drawer, Books For All, DocMind, GradientLab, NeuroViz and more.',
    'AceHack 5.0 Best All Girls Team; 6th overall of 250+ teams.',
    'NPTEL Python for Data Science: 85%, Silver + Elite, top 5%.',
    'Open to internships and entry-level roles in software, data and ML.',
  ],
};

const SECTIONS = [
  {
    id: 'about',
    title: 'About me',
    flower: 'Sunflower',
    items: [
      {
        ...photo('about'),
        text: 'I’m Divyanshi, a B.Tech CSE (Data Science) student at RGPV, Bhopal. I learn best by building, so I turn ideas that feel abstract into things you can click and watch. I also design: interfaces in Figma, graphics and motion in Canva.',
      },
      {
        title: 'Education',
        hasImage: false,
        points: [
          'B.Tech, CSE (Data Science), School of Information Technology, RGPV, Bhopal · 2024–2028',
          'Class XII (CBSE), 2024: 85.4%',
          'JEE Main 2024: 85.12 percentile',
        ],
      },
    ],
  },
  {
    id: 'skills',
    title: 'Skills',
    flower: 'Dahlia',
    items: [
      { title: 'Code', tags: ['Python', 'Go', 'R', 'JavaScript', 'SQL', 'HTML', 'CSS'] },
      {
        title: 'Data and ML',
        tags: ['pandas', 'NumPy', 'scikit-learn', 'Matplotlib', 'Seaborn', 'Plotly', 'Hugging Face'],
      },
      { title: 'Build and ship', tags: ['FastAPI', 'PostgreSQL', 'SQLAlchemy', 'Git', 'GitHub', 'Vercel'] },
      { title: 'Design', tags: ['Figma', 'Canva'] },
    ],
  },
  {
    id: 'projects',
    title: 'Projects',
    flower: 'Hydrangea',
    items: [
      {
        title: 'Forever Drawer',
        sub: 'Little things for someone you love, sent as one link.',
        ...photo('foreverDrawer'),
        links: LINKS.foreverDrawer,
        points: [
          'Problem: a chat message is too small for a letter, photos, a voice note and a song together.',
          'Built: email or Google login, a letter with up to 20 little things such as photos, video, voice notes, doodles and promise coupons, and a private link that opens without an account for 60 days (FastAPI, SQLAlchemy, PostgreSQL, plain HTML, CSS and JavaScript).',
          'Key decision: uploads live in object storage, never in the database.',
        ],
      },
      {
        title: 'Tarangini',
        sub: 'Wellness support that feels like an elder sister.',
        ...photo('tarangini'),
        links: LINKS.tarangini,
        points: [
          'Problem: low awareness of PMS, PCOS/PCOD and hormonal health.',
          'Built: cycle and symptom tracking, quizzes and daily tips, an AI assistant, an anonymous forum and Random Forest PCOS/PCOD likelihood analysis.',
          'My part: designed UI/UX and logo, in team The Powerpuff Girls at AceHack 5.0.',
        ],
      },
      {
        title: 'Books For All',
        sub: 'From Figma to a live digital library.',
        ...photo('booksForAll'),
        links: LINKS.booksForAll,
        points: [
          'Problem: I wanted more than a CRUD demo: a library people can actually use.',
          'Built: sign-up and JWT login, search, wishlist, issuing with plans, printable receipts (FastAPI, SQLAlchemy, PostgreSQL on Neon).',
        ],
      },
      {
        title: 'DocMind',
        sub: 'Ask your documents questions, privately.',
        ...photo('docMind'),
        links: LINKS.docMind,
        points: [
          'Problem: sensitive documents shouldn’t have to go to a paid API.',
          'Built: PDF upload and chat, with PyMuPDF, TF-IDF retrieval and RoBERTa answering on CPU, using Hugging Face Transformers.',
          'Key decision: overlapping chunks, so answers aren’t cut mid-sentence.',
        ],
      },
    ],
  },
  {
    id: 'ml',
    title: 'Machine learning projects',
    short: 'ML projects',
    flower: 'Lotus',
    items: [
      {
        title: 'GradientLab',
        sub: 'See how a neural network learns and understand gradient descent.',
        ...photo('gradientLab'),
        links: LINKS.gradientLab,
        points: [
          'Built: an interactive lab covering forward pass, loss, backpropagation and gradient descent.',
          'Explored: learning rates, training steps, loss curves and a 3D loss landscape.',
          'Built with: HTML, CSS, JavaScript, Plotly, Python, FastAPI, Vercel.',
        ],
      },
      {
        title: 'NeuroViz',
        sub: 'See the math inside a neural network.',
        ...photo('neuroViz'),
        links: LINKS.neuroViz,
        points: [
          'Built: a playground to create a neural network and watch its calculations in real time.',
          'Explored: input, hidden and output layers, weights, biases, Sigmoid, ReLU and Tanh.',
          'Built with: HTML, CSS, JavaScript, Python, FastAPI.',
        ],
      },
      {
        title: 'Loan approval prediction',
        sub: 'Predicting loan decisions with logistic regression.',
        ...photo('loanApproval'),
        links: LINKS.loanApproval,
        points: [
          'Built: a logistic regression model that predicts loan approval from a Kaggle dataset, with about 79% accuracy on unseen data.',
          'Explored: data cleaning, exploratory analysis, label encoding, the sigmoid curve and confusion matrix analysis.',
          'Built with: Python, pandas, NumPy, Matplotlib, Seaborn, scikit-learn.',
        ],
      },
      {
        title: 'Movie recommendation and classification',
        sub: 'Support Vector Machines on film data.',
        ...photo('movieRecommendation'),
        links: LINKS.movieRecommendation,
        points: [
          'Built: a system that classifies movies and recommends them from runtime, genre, IMDb rating and release year, using a Kaggle IMDb dataset.',
          'Explored: hyperplanes, support vectors, soft margins and linear, polynomial, RBF and sigmoid kernels.',
          'Built with: Python, pandas, NumPy, Matplotlib, Seaborn, scikit-learn.',
        ],
      },
      {
        title: 'Colour family classifier',
        sub: 'Teaching KNN to name a colour’s family.',
        ...photo('colourClassifier'),
        links: LINKS.colourClassifier,
        points: [
          'Built: a K-Nearest Neighbours classifier that predicts a colour’s family, trained on CSS3 colour codes.',
          'Explored: distance-based learning on RGB and hue values.',
          'Built with: Python, pandas, NumPy, Matplotlib, Seaborn, scikit-learn.',
        ],
      },
    ],
  },
  {
    id: 'achievements',
    title: 'Achievements',
    flower: 'Gladiolus',
    items: [
      {
        title: 'AceHack 5.0',
        ...photo('aceHack'),
        points: ['Best All Girls Team, ₹10,000 prize, 6th overall among 250+ teams, for building Tarangini.'],
      },
      {
        title: 'NPTEL',
        ...photo('nptel'),
        points: ['Python for Data Science (85%, Silver + Elite, top 5%).', 'Programming in Java.', 'DBMS.'],
      },
    ],
  },
  {
    id: 'training',
    title: 'Training and leadership',
    short: 'Training',
    flower: 'Dandelion',
    items: [
      {
        title: 'Drone Monitoring and Maintenance Technician',
        sub: 'NSDC/PMKVY · Rashtriya Raksha University, Bhopal',
        ...photo('droneCourse'),
        points: ['Operating, maintaining and analysing data from 5G-enabled drones.'],
      },
      {
        title: 'Graphic Design Head, GraphiXel',
        hasImage: false,
        points: ['Taught a 2-day Figma UI/UX session in first year.'],
      },
      { title: 'Student Volunteer', sub: 'Training and Placement Cell, UIT-RGPV', hasImage: false },
    ],
  },
  {
    id: 'design',
    title: 'Design and branding',
    short: 'Design',
    flower: 'Orchid',
    items: [
      {
        ...photo('design'),
        text: 'I design interfaces in Figma, and graphics and motion in Canva.',
        links: [['Branding Portfolio', BRANDING]],
      },
    ],
  },
  {
    id: 'gallery',
    title: 'Gallery',
    flower: 'Screwpine (ketaki)',
    gallery: { slots: 6, ...photo('gallery') },
    items: [],
  },
  {
    id: 'contact',
    title: 'Contact',
    flower: 'Tulips',
    contact: true,
    items: [
      {
        title: 'Let’s talk.',
        text: 'I’m open to internships and entry-level roles in software, data and ML.',
      },
    ],
  },
];
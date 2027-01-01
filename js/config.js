/* EDIT YOUR CONTENT HERE.
   Images: hasImage:true shows a slot; put file paths in images:[] to fill it.
   hasImage:false removes the slot and the text takes the full width.
   Resume: save your PDF as assets/resume.pdf, then set hasResume:true. */
const GH = 'https://github.com/DivyanshiGupta0210/';
const CONFIG = {
  name: 'Divyanshi Gupta',
  intro: 'B.Tech CSE (Data Science) student who builds full-stack and ML projects, and designs them too.',
  hasResume: false,
  resume: 'assets/resume.pdf',
  branding: 'https://divination-branding-portfolio.vercel.app/',
  links: [['Email','mailto:divyanshigupta0210@gmail.com'],
          ['LinkedIn','https://www.linkedin.com/in/divyanshi-gupta-b89389326/'],
          ['GitHub','https://github.com/DivyanshiGupta0210']],
  profile: { hasImage: true, images: [] },
  quick: ['B.Tech CSE (Data Science), RGPV Bhopal, 2024–2028.',
          'Built Books For All, DocMind, GradientLab, NeuroViz and more.',
          'AceHack 5.0 Best All Girls Team; 6th overall of 250+ teams.',
          'NPTEL Python for Data Science: 85%, Silver + Elite, top 5%.',
          'Open to internships and entry-level roles in software, data and ML.']
};
const SECTIONS = [
 {id:'about', title:'About me', flower:'Sunflower', items:[
   {hasImage:true, images:[], text:'I’m Divyanshi, a B.Tech CSE (Data Science) student at RGPV, Bhopal. I learn best by building, so I turn ideas that feel abstract, into things you can click and watch. I also design: interfaces in Figma, graphics and motion in Canva.'},
   {title:'Education', hasImage:false, points:['B.Tech, CSE (Data Science), School of Information Technology, RGPV, Bhopal · 2024–2028','Class XII (CBSE), 2024: 85.4%','JEE Main 2024: 85.12 percentile']}]},
 {id:'skills', title:'Skills', flower:'Dahlia', items:[
   {title:'Code', tags:['Python','Go','R','JavaScript','SQL','HTML','CSS']},
   {title:'Data and ML', tags:['pandas','NumPy','scikit-learn','Matplotlib','Seaborn','Plotly','Hugging Face']},
   {title:'Build and ship', tags:['FastAPI','PostgreSQL','SQLAlchemy','Git','GitHub','Vercel']},
   {title:'Design', tags:['Figma','Canva']}]},
 {id:'projects', title:'Projects', flower:'Hydrangea', items:[
   {title:'Books For All', sub:'From Figma to a live digital library.', hasImage:true, images:[],
    links:[['Live','https://books-for-all-gamma.vercel.app/'],['GitHub',GH+'books-for-all']],
    points:['Problem: I wanted more than a CRUD demo: a library people can actually use.','Built: sign-up and JWT login, search, wishlist, issuing with plans, printable receipts (FastAPI, SQLAlchemy, PostgreSQL on Neon).']},
   {title:'DocMind', sub:'Ask your documents questions, privately.', hasImage:true, images:[],
    links:[['GitHub',GH+'docmind-qna']],
    points:['Problem: sensitive documents shouldn’t have to go to a paid API.','Built: PDF upload and chat, with PyMuPDF, TF-IDF retrieval and RoBERTa answering on CPU, using Hugging Face Transformers.','Key decision: overlapping chunks, so answers aren’t cut mid-sentence.']},
   {title:'Tarangini', sub:'Wellness support that feels like an elder sister.', hasImage:true, images:[],
    links:[['Demo','https://www.youtube.com/watch?v=6PdV1mVhfIk'],['Devfolio','https://devfolio.co/projects/tarangini-3a71'],['GitHub',GH+'Taranginiapp']],
    points:['Problem: low awareness of PMS, PCOS/PCOD and hormonal health.','Built: cycle and symptom tracking, quizzes and daily tips, an AI assistant, an anonymous forum and Random Forest PCOS/PCOD likelihood analysis.','My part: designed UI/UX and logo, in team The Powerpuff Girls at AceHack 5.0.']}]},
 {id:'ml', title:'Machine learning projects', short:'ML projects', flower:'Lotus', items:[
   {title:'GradientLab', sub:'See how a neural network learns and understand gradient descent.', hasImage:true, images:[],
    links:[['Live','https://gradient-lab-tau.vercel.app/'],['GitHub',GH+'gradient-lab']],
    points:['Built: an interactive lab covering forward pass, loss, backpropagation and gradient descent.','Explored: learning rates, training steps, loss curves and a 3D loss landscape.','Built with: HTML, CSS, JavaScript, Plotly, Python, FastAPI, Vercel.']},
   {title:'NeuroViz', sub:'See the math inside a neural network.', hasImage:true, images:[],
    links:[['Live','https://neuroviz-neural-network-visualizer.vercel.app/'],['GitHub',GH+'neuroviz-neural-network-visualizer']],
    points:['Built: a playground to create a neural network and watch its calculations in real time.','Explored: input, hidden and output layers, weights, biases, Sigmoid, ReLU and Tanh.','Built with: HTML, CSS, JavaScript, Python, FastAPI.']},
   {title:'Loan approval prediction', sub:'Predicting loan decisions with logistic regression.', hasImage:false,
    links:[['GitHub',GH+'new-logistic-regression-loan-approval-model']],
    points:['Built: a logistic regression model that predicts loan approval from a Kaggle dataset, with about 79% accuracy on unseen data.','Explored: data cleaning, exploratory analysis, label encoding, the sigmoid curve and confusion matrix analysis.','Built with: Python, pandas, NumPy, Matplotlib, Seaborn, scikit-learn.']},
   {title:'Movie recommendation and classification', sub:'Support Vector Machines on film data.', hasImage:false,
    links:[['GitHub',GH+'movie-recommendation-svm']],
    points:['Built: a system that classifies movies and recommends them from runtime, genre, IMDb rating and release year, using a Kaggle IMDb dataset.','Explored: hyperplanes, support vectors, soft margins and linear, polynomial, RBF and sigmoid kernels.','Built with: Python, pandas, NumPy, Matplotlib, Seaborn, scikit-learn.']},
   {title:'Colour family classifier', sub:'Teaching KNN to name a colour’s family.', hasImage:false,
    links:[['GitHub',GH+'knn-color-selector']],
    points:['Built: a K-Nearest Neighbours classifier that predicts a colour’s family, trained on CSS3 colour codes.','Explored: distance-based learning on RGB and hue values.','Built with: Python, pandas, NumPy, Matplotlib, Seaborn, scikit-learn.']}]},
 {id:'achievements', title:'Achievements', flower:'Gladiolus', items:[
   {title:'AceHack 5.0', hasImage:true, images:[], points:['Best All Girls Team, ₹10,000 prize, 6th overall among 250+ teams, for building Tarangini.']},
   {title:'NPTEL', hasImage:true, images:[], points:['Python for Data Science (85%, Silver + Elite, top 5%).','Programming in Java.','DBMS.']}]},
 {id:'training', title:'Training and leadership', short:'Training', flower:'Dandelion', items:[
   {title:'Drone Monitoring and Maintenance Technician', sub:'NSDC/PMKVY · Rashtriya Raksha University, Bhopal', hasImage:true, images:[], points:['Operating, maintaining and analysing data from 5G-enabled drones.']},
   {title:'Graphic Design Head, GraphiXel', hasImage:false, sub:'Led GraphiXel - Graphic Design Wing · Growth Driven Pioneers', points:['Taught a 2-day online Figma UI/UX session in first year of Enginnering to students from various institutes.']},
   {title:'Student Volunteer', sub:'Training and Placement Cell, UIT-RGPV', hasImage:false}]},
 {id:'design', title:'Design and branding', short:'Design', flower:'Orchid', items:[
   {hasImage:true, images:[], text:'I design interfaces in Figma, and graphics and motion in Canva.', links:[['Branding Portfolio','https://divination-branding-portfolio.vercel.app/']]}]},
 {id:'gallery', title:'Gallery', flower:'Screwpine (ketaki)', gallery:{hasImage:true, slots:6, images:[]}, items:[]},
 {id:'contact', title:'Contact', flower:'Tulips', contact:true, items:[
   {title:'Let’s talk.', text:'I’m open to internships and entry-level roles in software, data and ML.'}]}
];
const courses = [
  { title: 'Introduction to AI for Work', level: 'Basic', rating: '4.7+', reviews: '12,717', category: 'Artificial Intelligence', duration: '2h 30m', description: 'Explore what AI is and how to use it responsibly for smarter, more productive work.', color: 'yellow' },
  { title: 'Introduction to SQL', level: 'Basic', rating: '4.8+', reviews: '55,393', category: 'Data Manipulation', duration: '45m', description: 'Learn how to create and query relational databases using SQL in just two hours.', color: 'blue' },
  { title: 'Intermediate SQL', level: 'Basic', rating: '4.8+', reviews: '36,204', category: 'Data Manipulation', duration: '5h', description: 'Learn to analyze data using SQL with hands-on practice queries.', color: 'blue' },
  { title: 'Joining Data in SQL', level: 'Basic', rating: '4.8+', reviews: '22,352', category: 'Data Manipulation', duration: '2h 30m', description: 'Learn to join tables, apply relational set theory, and work with subqueries.', color: 'blue' },
  { title: 'Data Manipulation with pandas', level: 'Basic', rating: '4.8+', reviews: '14,446', category: 'Data Manipulation', duration: '5h', description: 'Import, clean, analyze, and visualize data using pandas.', color: 'purple' },
  { title: 'LLM Application Fundamentals with LangChain', level: 'Intermediate', rating: '4.6+', reviews: '158', category: 'Artificial Intelligence', duration: '3h', description: 'Build conversational LLM applications with structured output, conversation history, and streaming.', color: 'green' },
  { title: 'Retrieval-Augmented Generation with LangChain', level: 'Intermediate', rating: '4.6+', reviews: '51', category: 'Artificial Intelligence', duration: '2h', description: 'Build knowledge-grounded LLM applications using retrieval-augmented generation (RAG).', color: 'green' },
  { title: 'LLM Tool Use with LangChain', level: 'Intermediate', rating: '4.6+', reviews: '38', category: 'Artificial Intelligence', duration: '3h', description: 'Extend LLM applications with tools for live data, computation, and real-world actions.', color: 'green' },
  { title: 'Prompt Engineering with LangChain', level: 'Intermediate', rating: '4.6+', reviews: '65', category: 'Artificial Intelligence', duration: '2h', description: 'Learn to write and systematically improve prompts through evaluation.', color: 'yellow' },
  { title: 'LLM Application Evaluation with LangSmith', level: 'Intermediate', rating: '4.6+', reviews: '60', category: 'Artificial Intelligence', duration: '2h', description: 'Measure and improve the quality of LLM applications.', color: 'purple' },
  { title: 'Agentic Systems with LangGraph', level: 'Intermediate', rating: '4.4+', reviews: '53', category: 'Artificial Intelligence', duration: '3h', description: 'Learn to build agentic systems using LangGraph.', color: 'orange' },
  { title: 'AI Safety and Ethics', level: 'Basic', rating: '—', reviews: '—', category: 'Artificial Intelligence', duration: '1h 30m', description: 'Develop the judgment to use AI safely, ethically, and responsibly in your work.', color: 'orange' },
];

const courseList = document.querySelector('#course-list');

function renderCourses(filter = 'all') {
  const visible = courses.filter(course => filter === 'all' || course.category === filter || course.level === filter);
  courseList.innerHTML = visible.map((course, index) => `
    <article class="course-row" style="--delay:${index * 45}ms">
      <div class="course-icon course-icon-${course.color}" aria-hidden="true"><span>${course.category === 'Data Manipulation' ? '&lt;/&gt;' : '✦'}</span></div>
      <div class="course-main">
        <div class="course-tags"><span>${course.level}</span><span>${course.category === 'Data Manipulation' ? 'Data & SQL' : 'AI'}</span></div>
        <h3>${course.title}</h3>
        <p>${course.description}</p>
      </div>
      <div class="course-meta">
        <span>${course.duration}</span>
        <span>${course.rating === '—' ? 'New course' : `<b>★ ${course.rating}</b> <small>(${course.reviews})</small>`}</span>
      </div>
      <a class="course-arrow" href="#" aria-label="Start ${course.title}">↗</a>
    </article>
  `).join('');
}

document.querySelectorAll('.filter').forEach(button => {
  button.addEventListener('click', () => {
    document.querySelector('.filter.active')?.classList.remove('active');
    button.classList.add('active');
    renderCourses(button.dataset.filter);
  });
});

const menuButton = document.querySelector('.menu-button');
menuButton.addEventListener('click', () => {
  const open = document.body.classList.toggle('menu-open');
  menuButton.setAttribute('aria-expanded', open);
});

document.querySelectorAll('nav a').forEach(link => link.addEventListener('click', () => {
  document.body.classList.remove('menu-open');
  menuButton.setAttribute('aria-expanded', 'false');
}));

const observer = new IntersectionObserver(entries => {
  entries.forEach(entry => {
    if (entry.isIntersecting) {
      entry.target.classList.add('visible');
      observer.unobserve(entry.target);
    }
  });
}, { threshold: 0.12 });

document.querySelectorAll('.reveal').forEach(el => observer.observe(el));

document.querySelector('.run-button').addEventListener('click', event => {
  const button = event.currentTarget;
  button.querySelector('span').textContent = 'Correct ✓';
  button.classList.add('success');
  setTimeout(() => {
    button.querySelector('span').textContent = 'Run code';
    button.classList.remove('success');
  }, 1800);
});

renderCourses();

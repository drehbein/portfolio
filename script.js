document.addEventListener('DOMContentLoaded', () => {
  alert('My portfolio website is currently under construction.\n\nAs of Dec. 2026, I\'m focusing on improving my Othello game.\n\nPlease check it out at devionrehbein.com/Othello');

  document.querySelector('nav').addEventListener('click', e => {
    if (!e.target.matches('a')) {
      return;
    }
    
    e.preventDefault();
    let targetAnchor = e.target;
    let url = new URL(targetAnchor.href);
    let articleToShow = url.pathname.split('/').filter(Boolean).pop();

    for (const article of document.querySelectorAll('article')) {
      article.classList.toggle('active', article.id === articleToShow);
    }
  });
});
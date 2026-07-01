import fetch from 'node-fetch';
(async () => {
  try {
    const res = await fetch('http://localhost:8080/api/jira/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ question: 'Which of my tickets are In Progress for the longest?' }),
    });
    console.log('status', res.status);
    console.log('headers', Object.fromEntries(res.headers.entries()));
    const text = await res.text();
    console.log('body', text);
  } catch (err) {
    console.error('ERROR', err);
  }
})();

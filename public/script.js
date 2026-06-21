(function () {
  const form = document.getElementById('chat-form');
  const input = document.getElementById('user-input');
  const chatBox = document.getElementById('chat-box');
  const submitButton = form.querySelector('button[type="submit"]');
  const RESPONSE_TIMEOUT_MS = 60000; // 60s timeout

  // Markdown to HTML parser
  function parseMarkdown(text) {
    let html = text
      // Escape special HTML chars first
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');

    // Bold: **text** or __text__
    html = html.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    html = html.replace(/__(.+?)__/g, '<strong>$1</strong>');

    // Italic: *text* or _text_
    html = html.replace(/\*(.+?)\*/g, '<em>$1</em>');
    html = html.replace(/_(.+?)_/g, '<em>$1</em>');

    // Underline: ~~text~~
    html = html.replace(/~~(.+?)~~/g, '<u>$1</u>');

    // Links: [text](url)
    html = html.replace(/\[(.+?)\]\((.+?)\)/g, '<a href="$2" target="_blank">$1</a>');

    // Code inline: `code`
    html = html.replace(/`(.+?)`/g, '<code>$1</code>');

    // Line breaks
    html = html.replace(/\n/g, '<br>');

    return html;
  }

  function scrollToBottom() {
    chatBox.scrollTop = chatBox.scrollHeight;
  }

  function setFormDisabled(disabled) {
    input.disabled = disabled;
    submitButton.disabled = disabled;
  }

  function appendMessage(role, text, { temporary = false, tempId = null, isHtml = false } = {}) {
    const msgWrapper = document.createElement('div');
    msgWrapper.className = `message ${role}`;
    msgWrapper.dataset.role = role;
    if (temporary) msgWrapper.dataset.temp = 'true';
    else msgWrapper.dataset.temp = 'false';
    if (tempId) msgWrapper.dataset.tempId = tempId;

    const msgContent = document.createElement('div');
    msgContent.className = 'msg-content';
    
    if (isHtml) {
      msgContent.innerHTML = text;
    } else {
      msgContent.textContent = text;
    }

    msgWrapper.appendChild(msgContent);
    chatBox.appendChild(msgWrapper);
    scrollToBottom();
    return msgWrapper;
  }

  function buildConversation() {
    const conv = [];
    const messages = chatBox.querySelectorAll('.message');
    messages.forEach((m) => {
      if (m.dataset.temp === 'true') return; // skip temporary messages
      const role = m.dataset.role === 'model' || m.dataset.role === 'bot' ? 'model' : 'user';
      const msgContent = m.querySelector('.msg-content');
      const text = msgContent ? msgContent.textContent.trim() : m.textContent.trim();
      if (text) conv.push({ role, text });
    });
    return conv;
  }

  async function sendConversation(conversation, signal) {
    const res = await fetch('/api/chat', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ conversation }),
      signal,
    });
    if (!res.ok) throw new Error(`Server responded with ${res.status}`);
    return res.json();
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const text = input.value.trim();
    if (!text) return;

    // Add user's message to chat (plain text, no HTML parsing)
    appendMessage('user', text);
    input.value = '';
    input.focus();

    // Disable input while waiting for response
    setFormDisabled(true);

    // Show temporary "Thinking..." message
    const tempId = `thinking-${Date.now()}`;
    const thinkingEl = appendMessage('model', 'Thinking...', {
      temporary: true,
      tempId,
    });

    // Build conversation from DOM (includes the new user message)
    const conversation = buildConversation();

    // Set up timeout for the request
    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), RESPONSE_TIMEOUT_MS);

    try {
      // Send POST request to backend
      const data = await sendConversation(conversation, controller.signal);
      clearTimeout(timeout);

      // Extract reply from response
      const reply = data && typeof data.result === 'string' ? data.result : null;

      if (reply) {
        // Parse markdown and replace "Thinking..." with actual reply
        const htmlReply = parseMarkdown(reply);
        const msgContent = thinkingEl.querySelector('.msg-content');
        msgContent.innerHTML = htmlReply;
        thinkingEl.dataset.temp = 'false';
        thinkingEl.dataset.role = 'model';
      } else {
        // No result in response
        const msgContent = thinkingEl.querySelector('.msg-content');
        msgContent.textContent = 'Sorry, no response received.';
        thinkingEl.classList.add('error');
        thinkingEl.dataset.temp = 'false';
      }
    } catch (err) {
      clearTimeout(timeout);
      const msgContent = thinkingEl.querySelector('.msg-content');
      // Handle network/timeout errors
      if (err.name === 'AbortError') {
        msgContent.textContent = 'Failed to get response from server. (timeout)';
      } else {
        msgContent.textContent = 'Failed to get response from server.';
      }
      thinkingEl.classList.add('error');
      thinkingEl.dataset.temp = 'false';
      console.error('Chat error:', err);
    } finally {
      // Re-enable form
      setFormDisabled(false);
      input.focus();
    }
  });

  // Focus input on page load
  input.focus();
})();

window.MATHMD_SAMPLE = `# Welcome to MathMD Studio

Turn **ChatGPT**, **Gemini**, and **Google AI Studio** study chats into clean, phone-ready **Responsive HTML**, **Desktop A4 PDF**, and **Mobile Phone PDF** — with sharp LaTeX math and readable tables.

> **Quick Start:** Tap **Paste** (or drop a \`.md\` / \`.txt\` file) on the left to replace this guide with your own notes. Your draft auto-saves locally in this browser.

---

### 1. How to Copy Properly from AI Chats (Important!)

To keep **headings**, **bold text**, **tables**, and **math formulas** intact, always copy as **Markdown** — not plain text:

* **Google AI Studio:** Click the **\`⋮\` (3-dot menu)** on a reply → choose **Copy as Markdown** *(do not use "Copy as text")*.
* **ChatGPT / Gemini / Claude:** Click the **Copy icon** directly under the AI message *(avoid highlighting text manually)*.
* **Downloading \`.md\` files from ChatGPT:** Ask for *"standard Markdown with \`$...$\` and \`$$...$$\` math (do not convert with Pandoc)"*.

---

### 2. Choose Your Best Export Format

Switch between **PC** and **Mobile 390px** above to watch this table automatically transform into clean stacked cards on phone screens:

| Export Option | Best For | Layout & Features | Privacy & Speed |
| :--- | :--- | :--- | :--- |
| **Download HTML** | Daily revision on **PC & Android** | Responsive layout, stacked mobile table cards, searchable **Contents** drawer | **Instant** • 100% local on your device |
| **Mobile PDF** | Sharing on **WhatsApp / Telegram** | Phone-sized **$4 \\times 7.5\\text{ in}$** pages, zero pinch-zooming, auto-fitted math | **1-Click (~3s)** via Cloudflare *(not stored)* |
| **Desktop PDF** | **Laptop reading** or **Xerox printing** | Crisp **A4** sheets with full tables *(switch to **Light** mode before Xerox printing)* | **1-Click (~3s)** via Cloudflare *(not stored)* |

---

### 3. Live Math & Formula Demo

MathMD Studio supports inline math like $E = mc^2$, conditional probability $P(A \\mid B) = \\frac{P(A \\cap B)}{P(B)}$, and sums $\\sum_{k=1}^{n} k = \\frac{n(n+1)}{2}$.

For any quadratic equation $ax^2 + bx + c = 0$ ($a \\neq 0$), the roots are given by:

$$x = \\frac{-b \\pm \\sqrt{b^2 - 4ac}}{2a}$$

Multi-line derivations using \`\\begin{align*}\` also render cleanly without needing extra \`$$\` tags:

\\begin{align*}
e^{i\\theta} &= \\cos\\theta + i\\sin\\theta \\\\
e^{i\\pi} + 1 &= 0
\\end{align*}

---

### 4. Code Blocks & Currency Protection

Dollar signs in prices ($50–$100) and inside code blocks (such as \`$HOME\`) stay untouched and are never mistaken for math:

\`\`\`python
def quadratic_discriminant(a: float, b: float, c: float) -> float:
    # Currency like $100 stays plain text inside code
    return b**2 - 4 * a * c

print("D =", quadratic_discriminant(1, -5, 6))
\`\`\`
`;

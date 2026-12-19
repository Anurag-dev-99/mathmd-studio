window.MATHMD_SAMPLE = `# MJ-10 Study Sheet: Theory of Equations & Higher Arithmetic

Welcome to **MathMD Studio** — paste any chat from Google AI Studio, Gemini, or ChatGPT on the left to preview and export clean **Responsive HTML**, **Desktop A4 PDF**, or **Mobile Phone PDF** with zero broken math.

---

### 1. Quick Concept Check (Polynomials & Congruences)

Every polynomial equation $f(x) = a_0 x^n + a_1 x^{n-1} + \\dots + a_n = 0$ ($a_0 \\neq 0$) of degree $n$ has **exactly $n$ roots** in $\\mathbb{C}$.

* **Descartes' Rule of Signs:** The number of positive real roots cannot exceed the sign changes in $f(x)$, and negative real roots cannot exceed sign changes in $f(-x)$.
* **Linear Congruence:** The congruence $9x \\equiv 12 \\pmod{15}$ has solutions because $\\gcd(9, 15) = 3 \\mid 12$ $\\rightarrow$ yielding $3$ incongruent solutions modulo $15$.
* **Euler's $\\phi$-Function:** For $n = 900 = 2^2 \\cdot 3^2 \\cdot 5^2$, we compute:

$$\\phi(900) = 900\\left(1 - \\frac{1}{2}\\right)\\left(1 - \\frac{1}{3}\\right)\\left(1 - \\frac{1}{5}\\right) = 240$$

> **Exam Tip:** Always check whether $x = 0$ is a root before applying Descartes' Rule of Signs, and remember that complex roots of real polynomials always occur in conjugate pairs $\\alpha \\pm i\\beta$.

---

### 2. Chapter-by-Chapter Study Roadmap

Try switching between **PC** and **Mobile** preview above to see this 4-column table adapt into stacked cards automatically:

| Order | Chapter & Pages | Core Topics | Must-Solve Problems |
| :--- | :--- | :--- | :--- |
| **Step 1** | **Ch 7: Descartes' Rule of Signs**<br>*(Pages 157–164)* | Counting $+ / -$ sign changes for $f(x)$ and $f(-x)$ | All 5 Worked Examples + PYQ Q2 ($x^4 + 15x^2 + 7x - 11 = 0$) |
| **Step 2** | **Ch 3: Symmetric Functions**<br>*(Pages 52–74)* | Evaluating $\\sum\\alpha^2, \\sum\\alpha^2\\beta, \\sum\\alpha^3, \\sum\\alpha^2\\beta^2$ | Worked Examples 1 to 9 + Newton's Theorem Ex 1–4 |
| **Step 3** | **Ch 5: Cardon's Method**<br>*(Pages 121–138)* | Solving $x^3 + px + q = 0$ (1 real root, equal roots, and $\\cos$ form) | All 10 Worked Examples (PYQ: $x^3 - 12x - 8\\sqrt{2} = 0$) |
| **Step 4** | **Number Theory: Congruences**<br>*(S.B. Malik, Ch 3–4)* | Chinese Remainder Theorem, Fermat's, Euler's & Wilson's Theorems | Ex 11 (Q1–Q4) + Evaluating $\\phi(n)$ and last digits of $3^{100}$ |

---

### 3. Block Equation & Code Shielding Check

For a depressed cubic $x^3 + 3Hx + G = 0$, Cardon's substitution $x = u + v$ gives:

$$x = \\left(-\\frac{G}{2} + \\sqrt{\\frac{G^2}{4} + H^3}\\right)^{1/3} + \\left(-\\frac{G}{2} - \\sqrt{\\frac{G^2}{4} + H^3}\\right)^{1/3}$$

Dollar signs inside code blocks (such as bash variables \`$HOME\`) stay protected and are never mangled as math:

\`\`\`python
def euler_phi(n: int) -> int:
    # Price test: $100 should never trigger LaTeX inside code
    result, p = n, 2
    while p * p <= n:
        if n % p == 0:
            while n % p == 0:
                n //= p
            result -= result // p
        p += 1
    return result - (result // n if n > 1 else 0)

print("phi(900) =", euler_phi(900))
\`\`\`
`;

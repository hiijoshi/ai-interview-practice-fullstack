const express = require("express");
const session = require("express-session");
const bcrypt = require("bcryptjs");
const sqlite3 = require("sqlite3").verbose();
const path = require("path");

const app = express();
const PORT = process.env.PORT || 3000;
const db = new sqlite3.Database(path.join(__dirname, "interview.db"));

app.use(express.json());
app.use(express.urlencoded({ extended: true }));

app.use(session({
  secret: "ai-interview-practice-secret-change-this",
  resave: false,
  saveUninitialized: false,
  cookie: {
    httpOnly: true,
    maxAge: 1000 * 60 * 60 * 24
  }
}));

app.use(express.static(path.join(__dirname, "public")));

function run(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.run(sql, params, function(err) {
      if (err) reject(err);
      else resolve(this);
    });
  });
}

function get(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.get(sql, params, function(err, row) {
      if (err) reject(err);
      else resolve(row);
    });
  });
}

function all(sql, params = []) {
  return new Promise((resolve, reject) => {
    db.all(sql, params, function(err, rows) {
      if (err) reject(err);
      else resolve(rows);
    });
  });
}

function requireLogin(req, res, next) {
  if (!req.session.user) {
    return res.status(401).json({ message: "Please login first" });
  }
  next();
}

function requireAdmin(req, res, next) {
  if (!req.session.user || req.session.user.role !== "admin") {
    return res.status(403).json({ message: "Admin access required" });
  }
  next();
}

function buildQuestionFilter(query) {
  const where = [];
  const params = [];

  if (query.category && query.category !== "All") {
    where.push("category = ?");
    params.push(query.category);
  }

  if (query.difficulty && query.difficulty !== "All") {
    where.push("difficulty = ?");
    params.push(query.difficulty);
  }

  if (query.search && query.search.trim()) {
    const s = `%${query.search.trim()}%`;
    where.push("(question LIKE ? OR answer LIKE ? OR category LIKE ? OR keywords LIKE ?)");
    params.push(s, s, s, s);
  }

  const sqlWhere = where.length ? "WHERE " + where.join(" AND ") : "";
  return { sqlWhere, params };
}

async function initDatabase() {
  await run(`
    CREATE TABLE IF NOT EXISTS users (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      name TEXT NOT NULL,
      email TEXT UNIQUE NOT NULL,
      password_hash TEXT NOT NULL,
      role TEXT DEFAULT 'student',
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS questions (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      category TEXT NOT NULL,
      difficulty TEXT NOT NULL,
      question TEXT NOT NULL,
      answer TEXT NOT NULL,
      keywords TEXT NOT NULL,
      hint TEXT,
      created_at TEXT DEFAULT CURRENT_TIMESTAMP
    )
  `);

  await run(`
    CREATE TABLE IF NOT EXISTS progress (
      user_id INTEGER NOT NULL,
      question_id INTEGER NOT NULL,
      shown INTEGER DEFAULT 0,
      known INTEGER DEFAULT 0,
      bookmarked INTEGER DEFAULT 0,
      score INTEGER,
      note TEXT DEFAULT '',
      updated_at TEXT DEFAULT CURRENT_TIMESTAMP,
      PRIMARY KEY (user_id, question_id),
      FOREIGN KEY (user_id) REFERENCES users(id),
      FOREIGN KEY (question_id) REFERENCES questions(id)
    )
  `);

  const admin = await get("SELECT id FROM users WHERE email = ?", ["admin@example.com"]);
  if (!admin) {
    const hash = await bcrypt.hash("admin123", 10);
    await run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      ["Admin", "admin@example.com", hash, "admin"]
    );
  }

  const count = await get("SELECT COUNT(*) AS total FROM questions");
  if (count.total === 0) {
    const seedQuestions = SEED_QUESTIONS;
    for (const q of seedQuestions) {
      await run(
        "INSERT INTO questions (category, difficulty, question, answer, keywords, hint) VALUES (?, ?, ?, ?, ?, ?)",
        [q.category, q.difficulty, q.question, q.answer, q.keywords, q.hint]
      );
    }
  }
}

const SEED_QUESTIONS = [
  {
    "category": "C",
    "difficulty": "Medium",
    "question": "What is the difference between stack memory and heap memory in C?",
    "answer": "Stack memory is used for local variables and function calls. It is automatically managed and faster. Heap memory is used for dynamic memory allocation using malloc, calloc, realloc, and free. Heap memory must be manually managed by the programmer.",
    "keywords": "stack,heap,local variables,dynamic memory,malloc,free",
    "hint": "Think about automatic memory vs manually allocated memory."
  },
  {
    "category": "C",
    "difficulty": "Hard",
    "question": "What is a dangling pointer?",
    "answer": "A dangling pointer is a pointer that still points to a memory location that has already been freed or deleted. Accessing it can cause undefined behavior or a program crash.",
    "keywords": "pointer,freed,deleted,undefined behavior,memory",
    "hint": "Focus on pointer address after memory is released."
  },
  {
    "category": "C",
    "difficulty": "Hard",
    "question": "What is a memory leak in C?",
    "answer": "A memory leak happens when dynamically allocated memory is not released using free. The program keeps consuming memory unnecessarily and may become slow or crash.",
    "keywords": "memory leak,allocated,free,consume memory,crash",
    "hint": "Think about malloc without free."
  },
  {
    "category": "C",
    "difficulty": "Medium",
    "question": "What is the difference between malloc() and calloc()?",
    "answer": "malloc allocates memory but does not initialize it. calloc allocates memory for multiple elements and initializes all bytes to zero.",
    "keywords": "malloc,calloc,initialize,zero,memory",
    "hint": "One function initializes memory to zero, the other does not."
  },
  {
    "category": "C",
    "difficulty": "Hard",
    "question": "What is segmentation fault?",
    "answer": "A segmentation fault occurs when a program tries to access memory that it is not allowed to access, such as null pointer dereference or out-of-bound array access.",
    "keywords": "segmentation fault,memory,null pointer,out of bounds,access",
    "hint": "Think about illegal memory access."
  },
  {
    "category": "C",
    "difficulty": "Medium",
    "question": "What is a function pointer in C?",
    "answer": "A function pointer stores the address of a function. It is useful for callbacks, menu-driven programs, and passing functions as arguments.",
    "keywords": "function pointer,address,function,callback,argument",
    "hint": "A pointer can point to data or to a function."
  },
  {
    "category": "C",
    "difficulty": "Easy",
    "question": "What is the difference between structure and union?",
    "answer": "In a structure, each member gets separate memory. In a union, all members share the same memory location. A union saves memory but only one member can hold a meaningful value at a time.",
    "keywords": "structure,union,separate memory,share memory,member",
    "hint": "Compare memory allocation of both."
  },
  {
    "category": "CPP",
    "difficulty": "Medium",
    "question": "What is compile-time and run-time polymorphism?",
    "answer": "Compile-time polymorphism is achieved using function overloading and operator overloading. Run-time polymorphism is achieved using virtual functions and method overriding.",
    "keywords": "compile-time,run-time,overloading,overriding,virtual function",
    "hint": "Think overloading vs overriding."
  },
  {
    "category": "CPP",
    "difficulty": "Hard",
    "question": "What is a virtual function in C++?",
    "answer": "A virtual function is a member function declared with the virtual keyword. It allows run-time polymorphism by calling the derived class function using a base class pointer.",
    "keywords": "virtual,run-time polymorphism,base class,derived class,pointer",
    "hint": "Virtual functions decide function call at run time."
  },
  {
    "category": "CPP",
    "difficulty": "Hard",
    "question": "What is a pure virtual function?",
    "answer": "A pure virtual function is declared by assigning zero to a virtual function, such as virtual void show() = 0. A class with a pure virtual function becomes an abstract class.",
    "keywords": "pure virtual,abstract class,virtual,zero,function",
    "hint": "It makes a class abstract."
  },
  {
    "category": "CPP",
    "difficulty": "Medium",
    "question": "What is the difference between abstraction and encapsulation?",
    "answer": "Abstraction hides implementation details and shows only essential features. Encapsulation binds data and methods together and protects data using access specifiers.",
    "keywords": "abstraction,encapsulation,hide,bind,access specifiers",
    "hint": "One hides details, the other wraps data and functions."
  },
  {
    "category": "CPP",
    "difficulty": "Hard",
    "question": "What is the diamond problem in C++?",
    "answer": "The diamond problem occurs in multiple inheritance when a class inherits from two classes that share a common base class. Virtual inheritance is used to solve ambiguity.",
    "keywords": "diamond problem,multiple inheritance,common base,ambiguity,virtual inheritance",
    "hint": "Think about duplicate base class paths."
  },
  {
    "category": "CPP",
    "difficulty": "Easy",
    "question": "What is STL in C++?",
    "answer": "STL stands for Standard Template Library. It provides ready-made data structures and algorithms such as vector, stack, queue, map, set, and sort.",
    "keywords": "STL,standard template library,vector,map,algorithm",
    "hint": "Ready-made containers and algorithms."
  },
  {
    "category": "Java",
    "difficulty": "Easy",
    "question": "Why is Java platform independent?",
    "answer": "Java is platform independent because Java source code is compiled into bytecode. This bytecode can run on any operating system that has JVM installed.",
    "keywords": "platform independent,bytecode,JVM,operating system,compiled",
    "hint": "Java runs on JVM, not directly on OS."
  },
  {
    "category": "Java",
    "difficulty": "Medium",
    "question": "What is the difference between JVM, JRE, and JDK?",
    "answer": "JVM executes Java bytecode. JRE provides the environment to run Java programs. JDK includes JRE and development tools like compiler and debugger.",
    "keywords": "JVM,JRE,JDK,bytecode,compiler",
    "hint": "JDK is for development, JRE is for running, JVM executes."
  },
  {
    "category": "Java",
    "difficulty": "Hard",
    "question": "What is the difference between abstract class and interface?",
    "answer": "An abstract class can have abstract and non-abstract methods, constructors, and variables. An interface defines methods that implementing classes must provide. A class can extend one abstract class but implement multiple interfaces.",
    "keywords": "abstract class,interface,methods,constructor,multiple",
    "hint": "Focus on inheritance and implementation difference."
  },
  {
    "category": "Java",
    "difficulty": "Medium",
    "question": "What is garbage collection in Java?",
    "answer": "Garbage collection is the automatic process of removing unused objects from memory. JVM performs garbage collection to manage memory.",
    "keywords": "garbage collection,unused objects,memory,JVM,automatic",
    "hint": "Java memory cleanup is automatic."
  },
  {
    "category": "Java",
    "difficulty": "Medium",
    "question": "What is the difference between == and equals() in Java?",
    "answer": "The == operator compares object references, while equals() compares object content if the equals method is properly overridden.",
    "keywords": "==,equals,reference,content,overridden",
    "hint": "Reference comparison vs content comparison."
  },
  {
    "category": "Java",
    "difficulty": "Hard",
    "question": "What are checked and unchecked exceptions?",
    "answer": "Checked exceptions are checked at compile time, such as IOException. Unchecked exceptions occur at runtime, such as NullPointerException and ArithmeticException.",
    "keywords": "checked exception,unchecked exception,compile time,runtime,IOException",
    "hint": "Think compile-time checking vs runtime errors."
  },
  {
    "category": "DBMS",
    "difficulty": "Medium",
    "question": "What is normalization in DBMS?",
    "answer": "Normalization is the process of organizing database tables to reduce data redundancy and improve data integrity.",
    "keywords": "normalization,database,tables,redundancy,integrity",
    "hint": "It reduces duplicate data."
  },
  {
    "category": "DBMS",
    "difficulty": "Hard",
    "question": "Explain 1NF, 2NF, and 3NF.",
    "answer": "1NF removes repeating groups and ensures atomic values. 2NF removes partial dependency. 3NF removes transitive dependency.",
    "keywords": "1NF,2NF,3NF,atomic,partial dependency,transitive dependency",
    "hint": "Each normal form removes a type of dependency issue."
  },
  {
    "category": "DBMS",
    "difficulty": "Hard",
    "question": "What are ACID properties?",
    "answer": "ACID stands for Atomicity, Consistency, Isolation, and Durability. These properties ensure reliable database transactions.",
    "keywords": "ACID,atomicity,consistency,isolation,durability,transaction",
    "hint": "Remember transaction safety properties."
  },
  {
    "category": "DBMS",
    "difficulty": "Medium",
    "question": "What is indexing in DBMS?",
    "answer": "Indexing improves the speed of data retrieval. It works like an index in a book and helps the database find records faster.",
    "keywords": "indexing,speed,retrieval,records,database",
    "hint": "Index makes searching faster."
  },
  {
    "category": "DBMS",
    "difficulty": "Medium",
    "question": "What is the difference between DELETE, TRUNCATE, and DROP?",
    "answer": "DELETE removes selected rows. TRUNCATE removes all rows from a table. DROP removes the complete table structure from the database.",
    "keywords": "DELETE,TRUNCATE,DROP,rows,table structure",
    "hint": "Rows vs all rows vs table structure."
  },
  {
    "category": "DBMS",
    "difficulty": "Hard",
    "question": "What is deadlock in DBMS?",
    "answer": "Deadlock occurs when two or more transactions wait for each other to release resources, and none of them can continue.",
    "keywords": "deadlock,transactions,wait,resources,release",
    "hint": "Two transactions block each other."
  },
  {
    "category": "OS",
    "difficulty": "Medium",
    "question": "What is the difference between process and thread?",
    "answer": "A process is a program in execution with its own memory space. A thread is a smaller execution unit inside a process and shares memory with other threads.",
    "keywords": "process,thread,execution,memory,shares",
    "hint": "Process owns memory; thread shares process memory."
  },
  {
    "category": "OS",
    "difficulty": "Medium",
    "question": "What is context switching?",
    "answer": "Context switching is the process of saving the current state of one process and loading the state of another process so the CPU can switch between them.",
    "keywords": "context switching,state,process,CPU,switch",
    "hint": "CPU changes from one process to another."
  },
  {
    "category": "OS",
    "difficulty": "Hard",
    "question": "What are the necessary conditions for deadlock?",
    "answer": "The four necessary conditions for deadlock are mutual exclusion, hold and wait, no preemption, and circular wait.",
    "keywords": "deadlock,mutual exclusion,hold and wait,no preemption,circular wait",
    "hint": "Remember the four deadlock conditions."
  },
  {
    "category": "OS",
    "difficulty": "Medium",
    "question": "What is paging?",
    "answer": "Paging is a memory management technique where memory is divided into fixed-size pages and frames. It helps avoid external fragmentation.",
    "keywords": "paging,memory management,pages,frames,fragmentation",
    "hint": "Memory is divided into fixed-size blocks."
  },
  {
    "category": "OS",
    "difficulty": "Medium",
    "question": "What is virtual memory?",
    "answer": "Virtual memory allows the system to use part of secondary storage as an extension of RAM. It helps run large programs even when physical RAM is limited.",
    "keywords": "virtual memory,secondary storage,RAM,large programs,memory",
    "hint": "Disk space acts like extra RAM."
  },
  {
    "category": "DSA",
    "difficulty": "Easy",
    "question": "What is time complexity?",
    "answer": "Time complexity describes how the running time of an algorithm increases with input size. Examples are O(1), O(n), O(log n), and O(n squared).",
    "keywords": "time complexity,algorithm,input size,O(n),O(log n)",
    "hint": "It measures algorithm running time growth."
  },
  {
    "category": "DSA",
    "difficulty": "Medium",
    "question": "What is the difference between array and linked list?",
    "answer": "An array stores elements in continuous memory and supports fast random access. A linked list stores nodes connected by pointers and supports easy insertion and deletion.",
    "keywords": "array,linked list,continuous memory,pointers,insertion,deletion",
    "hint": "Array has indexing; linked list has nodes."
  },
  {
    "category": "DSA",
    "difficulty": "Medium",
    "question": "What is binary search?",
    "answer": "Binary search is an efficient searching algorithm used on sorted arrays. It repeatedly divides the search space into half. Its time complexity is O(log n).",
    "keywords": "binary search,sorted,half,O(log n),search",
    "hint": "Works only on sorted data."
  },
  {
    "category": "DSA",
    "difficulty": "Hard",
    "question": "What is hashing?",
    "answer": "Hashing maps data to a fixed-size value called hash code. It is used for fast searching, insertion, and deletion.",
    "keywords": "hashing,hash code,searching,insertion,deletion",
    "hint": "Hash table gives fast access."
  },
  {
    "category": "DSA",
    "difficulty": "Hard",
    "question": "What is the difference between BFS and DFS?",
    "answer": "BFS explores nodes level by level using a queue. DFS explores depth-wise using a stack or recursion.",
    "keywords": "BFS,DFS,queue,stack,recursion,level",
    "hint": "BFS uses queue; DFS uses stack/recursion."
  },
  {
    "category": "Networking",
    "difficulty": "Easy",
    "question": "What is an IP address?",
    "answer": "An IP address is a unique address used to identify a device on a network.",
    "keywords": "IP address,unique,device,network,identify",
    "hint": "Device identity on a network."
  },
  {
    "category": "Networking",
    "difficulty": "Medium",
    "question": "What is the difference between TCP and UDP?",
    "answer": "TCP is connection-oriented and reliable. UDP is connectionless and faster but does not guarantee delivery.",
    "keywords": "TCP,UDP,connection-oriented,connectionless,reliable,faster",
    "hint": "Reliability vs speed."
  },
  {
    "category": "Networking",
    "difficulty": "Easy",
    "question": "What is DNS?",
    "answer": "DNS stands for Domain Name System. It converts domain names like google.com into IP addresses.",
    "keywords": "DNS,domain name system,domain,IP address,convert",
    "hint": "Domain name to IP address."
  },
  {
    "category": "Networking",
    "difficulty": "Medium",
    "question": "What is HTTPS?",
    "answer": "HTTPS is the secure version of HTTP. It uses encryption to protect communication between browser and server.",
    "keywords": "HTTPS,secure,HTTP,encryption,browser,server",
    "hint": "Secure HTTP uses encryption."
  },
  {
    "category": "Networking",
    "difficulty": "Hard",
    "question": "What is the OSI model?",
    "answer": "The OSI model is a seven-layer networking model: Physical, Data Link, Network, Transport, Session, Presentation, and Application.",
    "keywords": "OSI,seven layer,physical,network,transport,application",
    "hint": "Seven networking layers."
  },
  {
    "category": "Web",
    "difficulty": "Easy",
    "question": "What is the difference between frontend and backend?",
    "answer": "Frontend is the part users see and interact with. Backend handles server logic, database, authentication, and APIs.",
    "keywords": "frontend,backend,user,server,database,API",
    "hint": "Client-side vs server-side."
  },
  {
    "category": "Web",
    "difficulty": "Medium",
    "question": "What is an API?",
    "answer": "API stands for Application Programming Interface. It allows two software applications to communicate with each other.",
    "keywords": "API,application programming interface,software,communicate",
    "hint": "Software communication bridge."
  },
  {
    "category": "Web",
    "difficulty": "Medium",
    "question": "What is DOM?",
    "answer": "DOM stands for Document Object Model. It represents the HTML page as objects so JavaScript can modify content, style, and structure.",
    "keywords": "DOM,document object model,HTML,JavaScript,modify",
    "hint": "JavaScript uses DOM to change HTML."
  },
  {
    "category": "Web",
    "difficulty": "Hard",
    "question": "What is JWT authentication?",
    "answer": "JWT authentication uses JSON Web Token to verify users. After login, the server gives a token, and the client sends it with future requests.",
    "keywords": "JWT,token,authentication,login,server,client",
    "hint": "Login token-based authentication."
  },
  {
    "category": "Web",
    "difficulty": "Hard",
    "question": "What is CORS?",
    "answer": "CORS stands for Cross-Origin Resource Sharing. It is a browser security feature that controls how resources are shared between different domains.",
    "keywords": "CORS,cross-origin,resource sharing,browser,security,domain",
    "hint": "Browser controls cross-domain requests."
  }
];

app.post("/api/register", async (req, res) => {
  try {
    const { name, email, password } = req.body;

    if (!name || !email || !password) {
      return res.status(400).json({ message: "Name, email, and password are required" });
    }

    if (password.length < 4) {
      return res.status(400).json({ message: "Password must be at least 4 characters" });
    }

    const exists = await get("SELECT id FROM users WHERE email = ?", [email]);
    if (exists) {
      return res.status(400).json({ message: "Email already registered" });
    }

    const hash = await bcrypt.hash(password, 10);
    const result = await run(
      "INSERT INTO users (name, email, password_hash, role) VALUES (?, ?, ?, ?)",
      [name, email, hash, "student"]
    );

    const user = { id: result.lastID, name, email, role: "student" };
    req.session.user = user;
    res.json({ message: "Registration successful", user });
  } catch (err) {
    res.status(500).json({ message: "Registration failed", error: err.message });
  }
});

app.post("/api/login", async (req, res) => {
  try {
    const { email, password } = req.body;

    const user = await get("SELECT * FROM users WHERE email = ?", [email]);
    if (!user) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    const ok = await bcrypt.compare(password, user.password_hash);
    if (!ok) {
      return res.status(400).json({ message: "Invalid email or password" });
    }

    req.session.user = {
      id: user.id,
      name: user.name,
      email: user.email,
      role: user.role
    };

    res.json({ message: "Login successful", user: req.session.user });
  } catch (err) {
    res.status(500).json({ message: "Login failed", error: err.message });
  }
});

app.post("/api/logout", (req, res) => {
  req.session.destroy(() => {
    res.json({ message: "Logged out successfully" });
  });
});

app.get("/api/me", (req, res) => {
  res.json({ user: req.session.user || null });
});

app.get("/api/categories", requireLogin, async (req, res) => {
  const rows = await all("SELECT DISTINCT category FROM questions ORDER BY category");
  res.json({ categories: ["All", ...rows.map(r => r.category)] });
});

app.get("/api/questions", requireLogin, async (req, res) => {
  try {
    const { sqlWhere, params } = buildQuestionFilter(req.query);

    const rows = await all(`
      SELECT q.*,
             COALESCE(p.shown, 0) AS shown,
             COALESCE(p.known, 0) AS known,
             COALESCE(p.bookmarked, 0) AS bookmarked,
             p.score,
             COALESCE(p.note, '') AS note
      FROM questions q
      LEFT JOIN progress p
        ON p.question_id = q.id AND p.user_id = ?
      ${sqlWhere ? sqlWhere.replace("WHERE", "WHERE") : ""}
      ORDER BY q.category, q.id DESC
    `, [req.session.user.id, ...params]);

    res.json({ questions: rows });
  } catch (err) {
    res.status(500).json({ message: "Failed to load questions", error: err.message });
  }
});

app.get("/api/practice/next", requireLogin, async (req, res) => {
  try {
    const { sqlWhere, params } = buildQuestionFilter(req.query);
    const userId = req.session.user.id;

    const filtered = await all(`SELECT * FROM questions ${sqlWhere}`, params);

    if (filtered.length === 0) {
      return res.status(404).json({ message: "No question found for selected filters" });
    }

    const ids = filtered.map(q => q.id);
    const placeholders = ids.map(() => "?").join(",");

    const progressRows = await all(
      `SELECT question_id, shown FROM progress WHERE user_id = ? AND question_id IN (${placeholders})`,
      [userId, ...ids]
    );

    const shownSet = new Set(progressRows.filter(p => p.shown === 1).map(p => p.question_id));
    let remaining = filtered.filter(q => !shownSet.has(q.id));
    let cycleRestarted = false;

    if (remaining.length === 0) {
      await run(
        `UPDATE progress SET shown = 0, updated_at = CURRENT_TIMESTAMP
         WHERE user_id = ? AND question_id IN (${placeholders})`,
        [userId, ...ids]
      );
      remaining = filtered;
      cycleRestarted = true;
    }

    const question = remaining[Math.floor(Math.random() * remaining.length)];

    await run(
      `INSERT INTO progress (user_id, question_id, shown, updated_at)
       VALUES (?, ?, 1, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, question_id)
       DO UPDATE SET shown = 1, updated_at = CURRENT_TIMESTAMP`,
      [userId, question.id]
    );

    const progress = await get(
      "SELECT * FROM progress WHERE user_id = ? AND question_id = ?",
      [userId, question.id]
    );

    res.json({ question: { ...question, ...progress }, cycleRestarted });
  } catch (err) {
    res.status(500).json({ message: "Failed to get next question", error: err.message });
  }
});

app.post("/api/questions/:id/check", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const questionId = Number(req.params.id);
    const userAnswer = String(req.body.answer || "").toLowerCase();

    const q = await get("SELECT * FROM questions WHERE id = ?", [questionId]);
    if (!q) {
      return res.status(404).json({ message: "Question not found" });
    }

    const keywords = q.keywords.split(",").map(k => k.trim()).filter(Boolean);
    const matched = keywords.filter(k => userAnswer.includes(k.toLowerCase()));
    const score = keywords.length ? Math.round((matched.length / keywords.length) * 100) : 0;

    let feedback = "Needs improvement. Read the correct answer and try again.";
    if (score >= 75) feedback = "Excellent answer. You covered most important points.";
    else if (score >= 45) feedback = "Good answer, but add more technical keywords.";

    await run(
      `INSERT INTO progress (user_id, question_id, shown, score, updated_at)
       VALUES (?, ?, 1, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, question_id)
       DO UPDATE SET shown = 1, score = ?, updated_at = CURRENT_TIMESTAMP`,
      [userId, questionId, score, score]
    );

    res.json({
      score,
      matched,
      expectedKeywords: keywords,
      feedback
    });
  } catch (err) {
    res.status(500).json({ message: "Answer check failed", error: err.message });
  }
});

app.post("/api/progress/:questionId", requireLogin, async (req, res) => {
  try {
    const userId = req.session.user.id;
    const questionId = Number(req.params.questionId);
    const existing = await get(
      "SELECT * FROM progress WHERE user_id = ? AND question_id = ?",
      [userId, questionId]
    );

    const shown = req.body.shown !== undefined ? Number(req.body.shown) : (existing ? existing.shown : 0);
    const known = req.body.known !== undefined ? Number(req.body.known) : (existing ? existing.known : 0);
    const bookmarked = req.body.bookmarked !== undefined ? Number(req.body.bookmarked) : (existing ? existing.bookmarked : 0);
    const score = req.body.score !== undefined ? Number(req.body.score) : (existing ? existing.score : null);
    const note = req.body.note !== undefined ? String(req.body.note) : (existing ? existing.note : "");

    await run(
      `INSERT INTO progress (user_id, question_id, shown, known, bookmarked, score, note, updated_at)
       VALUES (?, ?, ?, ?, ?, ?, ?, CURRENT_TIMESTAMP)
       ON CONFLICT(user_id, question_id)
       DO UPDATE SET shown = ?, known = ?, bookmarked = ?, score = ?, note = ?, updated_at = CURRENT_TIMESTAMP`,
      [userId, questionId, shown, known, bookmarked, score, note, shown, known, bookmarked, score, note]
    );

    const progress = await get(
      "SELECT * FROM progress WHERE user_id = ? AND question_id = ?",
      [userId, questionId]
    );

    res.json({ message: "Progress saved", progress });
  } catch (err) {
    res.status(500).json({ message: "Progress save failed", error: err.message });
  }
});

app.get("/api/stats", requireLogin, async (req, res) => {
  try {
    const { sqlWhere, params } = buildQuestionFilter(req.query);
    const userId = req.session.user.id;

    const rows = await all(`
      SELECT q.id,
             COALESCE(p.shown, 0) AS shown,
             COALESCE(p.known, 0) AS known,
             COALESCE(p.bookmarked, 0) AS bookmarked,
             p.score
      FROM questions q
      LEFT JOIN progress p
        ON p.question_id = q.id AND p.user_id = ?
      ${sqlWhere}
    `, [userId, ...params]);

    const total = rows.length;
    const shown = rows.filter(r => r.shown === 1).length;
    const known = rows.filter(r => r.known === 1).length;
    const bookmarked = rows.filter(r => r.bookmarked === 1).length;
    const scores = rows.filter(r => r.score !== null && r.score !== undefined).map(r => r.score);
    const avgScore = scores.length ? Math.round(scores.reduce((a, b) => a + b, 0) / scores.length) : 0;

    res.json({ total, shown, known, bookmarked, avgScore });
  } catch (err) {
    res.status(500).json({ message: "Stats failed", error: err.message });
  }
});

app.post("/api/admin/questions", requireAdmin, async (req, res) => {
  try {
    const { category, difficulty, question, answer, keywords, hint } = req.body;

    if (!category || !difficulty || !question || !answer || !keywords) {
      return res.status(400).json({ message: "All fields are required" });
    }

    const result = await run(
      "INSERT INTO questions (category, difficulty, question, answer, keywords, hint) VALUES (?, ?, ?, ?, ?, ?)",
      [category, difficulty, question, answer, keywords, hint || ""]
    );

    res.json({ message: "Question added", id: result.lastID });
  } catch (err) {
    res.status(500).json({ message: "Question add failed", error: err.message });
  }
});

app.put("/api/admin/questions/:id", requireAdmin, async (req, res) => {
  try {
    const { category, difficulty, question, answer, keywords, hint } = req.body;

    await run(
      "UPDATE questions SET category = ?, difficulty = ?, question = ?, answer = ?, keywords = ?, hint = ? WHERE id = ?",
      [category, difficulty, question, answer, keywords, hint || "", req.params.id]
    );

    res.json({ message: "Question updated" });
  } catch (err) {
    res.status(500).json({ message: "Question update failed", error: err.message });
  }
});

app.delete("/api/admin/questions/:id", requireAdmin, async (req, res) => {
  try {
    await run("DELETE FROM progress WHERE question_id = ?", [req.params.id]);
    await run("DELETE FROM questions WHERE id = ?", [req.params.id]);
    res.json({ message: "Question deleted" });
  } catch (err) {
    res.status(500).json({ message: "Question delete failed", error: err.message });
  }
});

app.get("*", (req, res) => {
  res.sendFile(path.join(__dirname, "public", "index.html"));
});

initDatabase().then(() => {
  app.listen(PORT, () => {
    console.log(`AI Interview Practice Tool running on http://localhost:${PORT}`);
    console.log("Admin login: admin@example.com / admin123");
  });
}).catch(err => {
  console.error("Database initialization failed:", err);
});
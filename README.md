# TaskFlow — Smart Task Management

TaskFlow is a premium task management web application built with a modern glassmorphism design. It allows users to organize, track, and complete tasks with elegance and efficiency.

## 🚀 Features

- **User Authentication:** Secure JWT-based registration and login.
- **Kanban Board:** Organize tasks by status (To Do, In Progress, Done).
- **Drag-and-Drop:** Intuitive drag-and-drop interface for moving tasks between columns.
- **Real-time Updates:** WebSocket integration ensures tasks are updated instantly across all connected clients.
- **Filtering & Search:** Filter tasks by status, priority, or search by title.
- **Dashboard Stats:** Visual progress tracking with animated stats and a progress ring.
- **Responsive Design:** Fully responsive layout with a dedicated mobile sidebar menu.
- **Keyboard Shortcuts:** Press `N` to quickly create a new task.

## 🛠️ Technology Stack

- **Frontend:** Vanilla HTML, CSS (Custom Properties, Flexbox/Grid, Animations), JavaScript (ES6+).
- **Backend:** Node.js, Express.js.
- **Database:** SQLite (using `better-sqlite3` with WAL mode for performance).
- **Real-time:** `ws` (WebSockets).
- **Security:** `bcryptjs` for password hashing, `jsonwebtoken` for auth.

## 📦 Getting Started

### Prerequisites
- Node.js (v14 or higher)
- npm or yarn

### Installation

1. Clone the repository:
   ```bash
   git clone <repository-url>
   cd taskmanagementsystem
   ```

2. Install dependencies:
   ```bash
   npm install
   ```

3. Configure Environment Variables:
   Create a `.env` file in the root directory (if not present) and add your configuration:
   ```env
   PORT=3000
   JWT_SECRET=your_super_secret_key_here
   ```

4. Start the server:
   ```bash
   npm run dev
   ```
   *(Or use `npm start` for production mode)*

5. Open your browser and navigate to `http://localhost:3000`.

## 🎨 UI/UX Highlights

- **Glassmorphism Theme:** Beautiful translucent cards with blur effects over animated floating orbs.
- **Micro-interactions:** Smooth hover effects, subtle scale animations on click, and responsive loading skeletons.
- **Accessibility:** Focus states, hover feedback, and clear form validation.

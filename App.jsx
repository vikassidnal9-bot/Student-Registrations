// frontend/src/App.jsx
import { useState, useEffect } from 'react';
import './App.css';

const API_URL = 'http://localhost:5000';

// Format a date object to YYYY-MM-DD
const getTodayString = () => {
  const today = new Date();
  const yyyy = today.getFullYear();
  const mm = String(today.getMonth() + 1).padStart(2, '0');
  const dd = String(today.getDate()).padStart(2, '0');
  return `${yyyy}-${mm}-${dd}`;
};

// Format a date object to YYYY-MM
const getCurrentMonthString = () => {
  return getTodayString().slice(0, 7);
};

// Format numbers into Indian Rupee currency strings
const formatCurrency = (amount) => {
  return new Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR' }).format(amount);
};

// Format an ISO date into a readable string (e.g., Jul 6, 2026)
const formatDate = (dateStr) => {
  const date = new Date(dateStr);
  return date.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' });
};

// Main application component
const App = () => {
  // Add Expense State
  const [title, setTitle] = useState('');
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState('Food');
  const [date, setDate] = useState(getTodayString());
  const [formError, setFormError] = useState('');

  // Summary State
  const [summaryMonth, setSummaryMonth] = useState(getCurrentMonthString());
  const [summaryData, setSummaryData] = useState(null);
  const [isSummaryLoading, setIsSummaryLoading] = useState(false);

  // Expense List State
  const [expenses, setExpenses] = useState([]);
  const [isExpensesLoading, setIsExpensesLoading] = useState(false);
  const [categoryFilter, setCategoryFilter] = useState('');
  const [page, setPage] = useState(1);
  const [totalPages, setTotalPages] = useState(1);

  // Fetch summary data for the selected month
  const fetchSummary = async (monthToFetch) => {
    setIsSummaryLoading(true);
    try {
      const response = await fetch(`${API_URL}/expenses/summary?month=${monthToFetch}`);
      const data = await response.json();
      setSummaryData(data);
    } catch (error) {
      console.error(error);
    } finally {
      setIsSummaryLoading(false);
    }
  };

  // Fetch the paginated and filtered list of expenses
  const fetchExpenses = async (pageToFetch, catFilter) => {
    setIsExpensesLoading(true);
    try {
      const query = new URLSearchParams({ page: pageToFetch, limit: 10 });
      if (catFilter) query.append('category', catFilter);
      
      const response = await fetch(`${API_URL}/expenses?${query.toString()}`);
      const data = await response.json();
      setExpenses(data.data);
      setTotalPages(data.totalPages);
      setPage(data.page);
    } catch (error) {
      console.error(error);
    } finally {
      setIsExpensesLoading(false);
    }
  };

  // Handle the submission of a new expense
  const handleAddExpense = async (e) => {
    e.preventDefault();
    if (!title.trim() || Number(amount) <= 0) {
      setFormError('Please enter a title and a valid amount.');
      return;
    }
    setFormError('');

    try {
      const response = await fetch(`${API_URL}/expenses`, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ title, amount: Number(amount), category, date })
      });
      if (response.ok) {
        setTitle('');
        setAmount('');
        fetchExpenses(1, categoryFilter);
        fetchSummary(summaryMonth);
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Handle deleting an expense
  const handleDelete = async (id) => {
    try {
      const response = await fetch(`${API_URL}/expenses/${id}`, { method: 'DELETE' });
      if (response.ok) {
        fetchExpenses(page, categoryFilter);
        fetchSummary(summaryMonth);
      }
    } catch (error) {
      console.error(error);
    }
  };

  // Handle changing the category filter for the list
  const handleFilterChange = (e) => {
    const newFilter = e.target.value === 'All Categories' ? '' : e.target.value;
    setCategoryFilter(newFilter);
    setPage(1);
  };

  // Initial data load on mount
  useEffect(() => {
    fetchExpenses(1, '');
    fetchSummary(getCurrentMonthString());
  }, []);

  // Re-fetch summary when month changes
  useEffect(() => {
    fetchSummary(summaryMonth);
  }, [summaryMonth]);

  // Re-fetch expenses when page or filter changes
  useEffect(() => {
    fetchExpenses(page, categoryFilter);
  }, [page, categoryFilter]);

  const highestCategoryTotal = summaryData?.categories?.length 
    ? Math.max(...summaryData.categories.map(c => c.total)) 
    : 0;

  return (
    <div className="container">
      <h1>💰 Expense Tracker</h1>

      {/* Add Expense Section */}
      <div className="card">
        <form className="add-form" onSubmit={handleAddExpense}>
          <input
            type="text"
            placeholder="What did you spend on?"
            value={title}
            onChange={(e) => setTitle(e.target.value)}
          />
          <input
            type="number"
            step="0.01"
            min="0"
            placeholder="Amount (₹)"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
          />
          <select value={category} onChange={(e) => setCategory(e.target.value)}>
            <option value="Food">Food</option>
            <option value="Transport">Transport</option>
            <option value="Bills">Bills</option>
            <option value="Entertainment">Entertainment</option>
            <option value="Other">Other</option>
          </select>
          <input
            type="date"
            value={date}
            onChange={(e) => setDate(e.target.value)}
          />
          <button type="submit" className="submit-btn">Add Expense</button>
        </form>
        {formError && <p className="error-text">{formError}</p>}
      </div>

      {/* Monthly Summary Section */}
      <div className="card">
        <input
          type="month"
          className="month-picker"
          value={summaryMonth}
          onChange={(e) => setSummaryMonth(e.target.value)}
        />
        <div className="summary-content">
          {isSummaryLoading ? (
            <p>Loading summary...</p>
          ) : !summaryData?.categories?.length ? (
            <p>No expenses recorded for this month.</p>
          ) : (
            <>
              {summaryData.categories.map((cat) => (
                <div key={cat.category} className="summary-bar-container">
                  <div className="summary-bar-text">
                    <span>{cat.category}</span>
                    <span>{formatCurrency(cat.total)}</span>
                  </div>
                  <div className="summary-bar-track">
                    <div 
                      className="summary-bar-fill" 
                      style={{ width: `${(cat.total / highestCategoryTotal) * 100}%` }}
                    ></div>
                  </div>
                </div>
              ))}
              <p className="grand-total"><strong>Total: {formatCurrency(summaryData.grandTotal)}</strong></p>
            </>
          )}
        </div>
      </div>

      {/* All Expenses Section */}
      <div className="card">
        <select className="filter-dropdown" value={categoryFilter || 'All Categories'} onChange={handleFilterChange}>
          <option value="All Categories">All Categories</option>
          <option value="Food">Food</option>
          <option value="Transport">Transport</option>
          <option value="Bills">Bills</option>
          <option value="Entertainment">Entertainment</option>
          <option value="Other">Other</option>
        </select>

        <div className="expense-list">
          {isExpensesLoading ? (
            <p>Loading expenses...</p>
          ) : expenses.length === 0 ? (
            <p>No expenses found.</p>
          ) : (
            expenses.map((exp) => (
              <div key={exp.id} className="expense-row">
                <div className="expense-details">
                  <strong>{exp.title}</strong>
                  <span className="category-pill">{exp.category}</span>
                  <span className="expense-date">{formatDate(exp.date)}</span>
                </div>
                <div className="expense-actions">
                  <span className="expense-amount">{formatCurrency(exp.amount)}</span>
                  <button onClick={() => handleDelete(exp.id)} className="delete-btn">Delete</button>
                </div>
              </div>
            ))
          )}
        </div>

        <div className="pagination">
          <button 
            disabled={page <= 1} 
            onClick={() => setPage(page - 1)}
          >
            ◀ Prev
          </button>
          <span>Page {page} of {totalPages}</span>
          <button 
            disabled={page >= totalPages} 
            onClick={() => setPage(page + 1)}
          >
            Next ▶
          </button>
        </div>
      </div>
    </div>
  );
};

export default App;
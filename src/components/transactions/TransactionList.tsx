import { useState, useMemo, useEffect, useRef } from 'react'
import { useQuery } from '@tanstack/react-query'
import { getTransactions, type Transaction } from '@/api/transactions'
import { getCategories } from '@/api/categories'
import { Link } from 'react-router-dom'
import { Input } from '@/components/ui/input'
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select"
import { Button } from '@/components/ui/button'
import { Search, ArrowDownLeft, ArrowUpRight, ArrowRightLeft, ChevronLeft, ChevronRight, Receipt, SearchX, AlertCircle, Plus } from 'lucide-react'
import { TransactionModal } from './TransactionModal'

interface TransactionListProps {
  accountId?: string
  onAddTransaction?: () => void
}

export function TransactionList({ accountId, onAddTransaction }: TransactionListProps) {
  const {
    data: transactions,
    isLoading,
    isError,
    isFetching,
    refetch,
  } = useQuery({ queryKey: ['transactions'], queryFn: getTransactions })
  const { data: categories } = useQuery({ queryKey: ['categories'], queryFn: getCategories })
  
  const [search, setSearch] = useState('')
  const [filterType, setFilterType] = useState('all')
  const [filterCategory, setFilterCategory] = useState('all')
  const [filterDate, setFilterDate] = useState('all')
  
  const [currentPage, setCurrentPage] = useState(1)
  const itemsPerPage = 10
  
  const [selectedTx, setSelectedTx] = useState<Transaction | null>(null)

  const scopedTransactions = useMemo(() => {
    if (!transactions) return []
    if (accountId) {
      return transactions.filter(tx => tx.account_id === accountId || tx.transfer_to_account_id === accountId)
    }
    return transactions
  }, [transactions, accountId])

  const filteredTransactions = useMemo(() => {
    let filtered = scopedTransactions

    // Filter by type
    if (filterType !== 'all') {
      filtered = filtered.filter(tx => tx.type === filterType)
    }

    // Filter by category
    if (filterCategory !== 'all') {
      filtered = filtered.filter(tx => tx.category_id === filterCategory)
    }

    // Filter by date
    if (filterDate !== 'all') {
      const today = new Date()
      today.setHours(0, 0, 0, 0)
      
      filtered = filtered.filter(tx => {
        const txDate = new Date(tx.date)
        txDate.setHours(0, 0, 0, 0)
        
        switch (filterDate) {
          case 'today':
            return txDate.getTime() === today.getTime()
          case 'yesterday':
            const yesterday = new Date(today)
            yesterday.setDate(yesterday.getDate() - 1)
            return txDate.getTime() === yesterday.getTime()
          case 'this_week':
            const startOfWeek = new Date(today)
            startOfWeek.setDate(today.getDate() - today.getDay())
            return txDate >= startOfWeek
          case 'this_month':
            return txDate.getMonth() === today.getMonth() && txDate.getFullYear() === today.getFullYear()
          default:
            return true
        }
      })
    }

    // Filter by search
    if (search) {
      const s = search.toLowerCase()
      filtered = filtered.filter(tx => {
        const matchName = tx.notes?.toLowerCase().includes(s)
        const matchCat = tx.categories?.name.toLowerCase().includes(s)
        const matchAcc = tx.accounts?.name.toLowerCase().includes(s)
        return matchName || matchCat || matchAcc
      })
    }

    return filtered
  }, [scopedTransactions, filterType, filterCategory, filterDate, search])

  const hasActiveFilters =
    search.length > 0 ||
    filterType !== 'all' ||
    filterCategory !== 'all' ||
    filterDate !== 'all'

  const handleResetFilters = () => {
    setSearch('')
    setFilterType('all')
    setFilterCategory('all')
    setFilterDate('all')
    setCurrentPage(1)
  }

  const totalPages = Math.ceil(filteredTransactions.length / itemsPerPage)
  const safePage = Math.min(currentPage, Math.max(1, totalPages))
  const prevAccountIdRef = useRef(accountId)

  useEffect(() => {
    if (prevAccountIdRef.current !== accountId) {
      prevAccountIdRef.current = accountId
      setCurrentPage(1)
    } else if (totalPages > 0 && currentPage > totalPages) {
      setCurrentPage(totalPages)
    }
  }, [accountId, currentPage, totalPages])

  const paginatedTransactions = filteredTransactions.slice(
    (safePage - 1) * itemsPerPage,
    safePage * itemsPerPage
  )

  const hasCachedData = transactions !== undefined
  const showFullError = isError && !hasCachedData
  const showRefreshError = isError && hasCachedData

  return (
    <div className="space-y-4">
      <div className="flex flex-col sm:flex-row flex-wrap gap-4 items-center bg-card p-4 rounded-xl border shadow-sm w-full">
        <div className="relative flex-1 w-full min-w-[200px]">
          <Search className="absolute left-2.5 top-2.5 h-4 w-4 text-muted-foreground" />
          <Input 
            placeholder="Search transactions..." 
            className="pl-8 bg-transparent border-zinc-200 dark:border-zinc-800" 
            value={search}
            onChange={e => {
              setSearch(e.target.value)
              setCurrentPage(1)
            }}
          />
        </div>
        
        <Select value={filterDate} onValueChange={v => {
          setFilterDate(v)
          setCurrentPage(1)
        }}>
          <SelectTrigger className="w-full sm:w-[150px] bg-transparent border-zinc-200 dark:border-zinc-800">
            <SelectValue placeholder="Date" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Time</SelectItem>
            <SelectItem value="today">Today</SelectItem>
            <SelectItem value="yesterday">Yesterday</SelectItem>
            <SelectItem value="this_week">This Week</SelectItem>
            <SelectItem value="this_month">This Month</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filterType} onValueChange={v => {
          setFilterType(v)
          setCurrentPage(1)
        }}>
          <SelectTrigger className="w-full sm:w-[150px] bg-transparent border-zinc-200 dark:border-zinc-800">
            <SelectValue placeholder="Type" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Types</SelectItem>
            <SelectItem value="expense">Expenses</SelectItem>
            <SelectItem value="income">Income</SelectItem>
            <SelectItem value="transfer">Transfers</SelectItem>
          </SelectContent>
        </Select>

        <Select value={filterCategory} onValueChange={v => {
          setFilterCategory(v)
          setCurrentPage(1)
        }}>
          <SelectTrigger className="w-full sm:w-[150px] bg-transparent border-zinc-200 dark:border-zinc-800">
            <SelectValue placeholder="Category" />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="all">All Categories</SelectItem>
            {categories?.map(cat => (
              <SelectItem key={cat.id} value={cat.id}>{cat.name}</SelectItem>
            ))}
          </SelectContent>
        </Select>
      </div>

      <div className="space-y-4">
        {showRefreshError && (
          <div
            role="alert"
            className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-red-200 dark:border-red-900/50 bg-red-50/70 dark:bg-red-950/30 px-4 py-3 text-sm"
          >
            <div className="flex items-start sm:items-center gap-2 min-w-0 text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0 mt-0.5 sm:mt-0" aria-hidden="true" />
              <span className="break-words">
                Couldn&apos;t refresh transactions. Showing your last loaded data.
              </span>
            </div>
            <Button
              variant="outline"
              size="sm"
              className="w-full sm:w-auto shrink-0"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              {isFetching ? 'Retrying...' : 'Try again'}
            </Button>
          </div>
        )}

        {isLoading ? (
          <div role="status" className="text-center py-10 text-muted-foreground">Loading transactions...</div>
        ) : showFullError ? (
          <div role="alert" className="flex flex-col items-center justify-center text-center px-4 py-12 bg-card rounded-xl border border-dashed shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400 flex items-center justify-center mb-4">
              <AlertCircle className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold">Unable to load transactions</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm break-words">
              We couldn&apos;t load your transactions right now. Please check your connection and try again.
            </p>
            <Button
              variant="outline"
              size="sm"
              className="mt-4"
              onClick={() => void refetch()}
              disabled={isFetching}
            >
              {isFetching ? 'Retrying...' : 'Try again'}
            </Button>
          </div>
        ) : scopedTransactions.length === 0 ? (
          <div role="status" className="flex flex-col items-center justify-center text-center px-4 py-12 bg-card rounded-xl border-2 border-dashed shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400 flex items-center justify-center mb-4">
              <Receipt className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold">
              {accountId ? 'No transactions for this account yet' : 'No transactions yet'}
            </h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              {accountId
                ? 'Record an income, expense, or transfer involving this account to see its activity here.'
                : 'Start tracking your income, expenses, and transfers by adding your first transaction.'}
            </p>
            {onAddTransaction ? (
              <Button
                onClick={onAddTransaction}
                className="mt-5 w-full sm:w-auto max-w-full h-auto min-h-9 py-2 whitespace-normal text-center bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg"
              >
                <Plus aria-hidden="true" /> Add your first transaction
              </Button>
            ) : (
              <Button
                asChild
                className="mt-5 w-full sm:w-auto max-w-full h-auto min-h-9 py-2 whitespace-normal text-center bg-gradient-to-r from-emerald-500 to-teal-600 hover:from-emerald-600 hover:to-teal-700 text-white shadow-lg"
              >
                <Link to="/transactions">
                  <Plus aria-hidden="true" /> Add your first transaction
                </Link>
              </Button>
            )}
          </div>
        ) : filteredTransactions.length === 0 ? (
          <div role="status" className="flex flex-col items-center justify-center text-center px-4 py-12 bg-card rounded-xl border border-dashed shadow-sm">
            <div className="w-12 h-12 rounded-xl bg-zinc-100 text-zinc-600 dark:bg-zinc-800 dark:text-zinc-400 flex items-center justify-center mb-4">
              <SearchX className="h-6 w-6" aria-hidden="true" />
            </div>
            <h3 className="text-base font-semibold">No matching transactions</h3>
            <p className="text-sm text-muted-foreground mt-1 max-w-sm">
              No transactions match your current search or filters. Try adjusting them to see more results.
            </p>
            {hasActiveFilters && (
              <Button variant="outline" size="sm" className="mt-4" onClick={handleResetFilters}>
                Clear filters
              </Button>
            )}
          </div>
        ) : (
          <div className="space-y-3">
            {paginatedTransactions.map(tx => {
              const isIncome = tx.type === 'income' || (tx.type === 'transfer' && tx.transfer_to_account_id === accountId)
              const isExpense = tx.type === 'expense' || (tx.type === 'transfer' && tx.account_id === accountId)
              
              return (
                <div 
                  key={tx.id} 
                  onClick={() => setSelectedTx(tx)}
                  className="flex items-center justify-between p-4 rounded-xl border bg-card text-card-foreground hover:bg-zinc-50 dark:hover:bg-zinc-900 hover:shadow-md transition-all cursor-pointer group"
                >
                  <div className="flex items-center gap-4 min-w-0 flex-1">
                    <div className={`p-2.5 rounded-xl ${
                      isIncome && tx.type !== 'transfer' ? 'bg-emerald-100 text-emerald-600 dark:bg-emerald-900/30 dark:text-emerald-400' :
                      isExpense && tx.type !== 'transfer' ? 'bg-red-100 text-red-600 dark:bg-red-900/30 dark:text-red-400' :
                      'bg-blue-100 text-blue-600 dark:bg-blue-900/30 dark:text-blue-400'
                    } group-hover:scale-110 transition-transform`}>
                      {tx.type === 'income' && <ArrowDownLeft className="h-5 w-5" />}
                      {tx.type === 'expense' && <ArrowUpRight className="h-5 w-5" />}
                      {tx.type === 'transfer' && <ArrowRightLeft className="h-5 w-5" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold text-base truncate">
                        {tx.type === 'transfer' 
                          ? tx.account_id === accountId 
                            ? `Transfer to ${tx.transfer_to_account?.name}`
                            : `Transfer from ${tx.accounts?.name}`
                          : tx.notes || tx.categories?.name || 'Uncategorized'}
                      </p>
                      <p className="text-xs text-muted-foreground mt-0.5 truncate">
                        {new Date(tx.date).toLocaleDateString()} • {tx.type === 'transfer' ? 'Transfer' : tx.categories?.name || 'Other'} {!accountId && `• ${tx.accounts?.name}`}
                      </p>
                    </div>
                  </div>
                  <div className={`font-bold text-lg shrink-0 ${
                    isIncome && tx.type !== 'transfer' ? 'text-emerald-500' :
                    isExpense && tx.type !== 'transfer' ? 'text-red-500' :
                    isIncome ? 'text-emerald-500' : 'text-red-500'
                  }`}>
                    {isExpense ? '-' : '+'}${Number(tx.amount).toLocaleString('en-US', { minimumFractionDigits: 2 })}
                  </div>
                </div>
              )
            })}
          </div>
        )}
      </div>

      {!isLoading && !showFullError && totalPages > 1 && (
        <div className="flex items-center justify-between pt-4">
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setCurrentPage(Math.max(1, safePage - 1))}
            disabled={safePage === 1}
          >
            <ChevronLeft className="h-4 w-4 mr-1" /> Previous
          </Button>
          <span className="text-sm text-muted-foreground">
            Page {safePage} of {totalPages}
          </span>
          <Button 
            variant="outline" 
            size="sm"
            onClick={() => setCurrentPage(Math.min(totalPages, safePage + 1))}
            disabled={safePage === totalPages}
          >
            Next <ChevronRight className="h-4 w-4 ml-1" />
          </Button>
        </div>
      )}

      <TransactionModal 
        transaction={selectedTx} 
        isOpen={!!selectedTx} 
        onClose={() => setSelectedTx(null)} 
      />
    </div>
  )
}

import { useCallback, useEffect, useState } from "react"

import { api, type Page, type Project, type Stats, type Suggestion, type SuggestionFilters } from "@/lib/api"

/**
 * Everything the signed-in app shows: projects, dashboard stats (optionally for one project) and the
 * current page of suggestions. Call refresh() after any write to refetch all three.
 *
 * Each response is stored with the request it answers, so:
 *  - "loading" is derived (the shown data is for an older request) instead of set inside an effect
 *  - a slow response for old filters can never overwrite a newer one
 */
export function useLedgerData(filters: SuggestionFilters, statsProject: string | undefined) {
  const [version, setVersion] = useState(0)
  const [projects, setProjects] = useState<Project[] | null>(null)
  const [stats, setStats] = useState<{ key: string; data: Stats } | null>(null)
  const [list, setList] = useState<{ key: string; data: Page<Suggestion> } | null>(null)
  const [error, setError] = useState("")

  const refresh = useCallback(() => setVersion((n) => n + 1), [])
  const fail = (e: unknown) => setError((e as Error).message)

  useEffect(() => {
    let current = true
    api
      .projects()
      .then((p) => current && setProjects(p))
      .catch(fail)
    return () => {
      current = false
    }
  }, [version])

  const statsKey = `${statsProject ?? "all"}:${version}`
  useEffect(() => {
    let current = true
    api
      .stats(statsProject)
      .then((data) => current && setStats({ key: statsKey, data }))
      .catch(fail)
    return () => {
      current = false
    }
  }, [statsProject, statsKey])

  const listKey = `${JSON.stringify(filters)}:${version}`
  useEffect(() => {
    let current = true
    api
      .suggestions(filters)
      .then((data) => {
        if (!current) return
        setList({ key: listKey, data })
        setError("")
      })
      .catch(fail)
    return () => {
      current = false
    }
  }, [filters, listKey])

  return {
    projects,
    stats: stats?.data ?? null,
    page: list?.data ?? null,
    listLoading: list?.key !== listKey,
    error,
    setError,
    refresh,
  }
}

import { Search } from "lucide-react";
import { useSearch } from "./useSearch";
import { buildSearchAction, getSearchResults } from "./search-engine";
import type { PopProps } from "../types";
import "./search.css";

export function SearchPop({ pop, onAction }: PopProps) {
  const { query, handleQuery } = useSearch(pop.widgetData, pop.body);
  const results = getSearchResults(pop.widgetData);

  const submit = () => {
    if (query.trim() !== "") onAction(pop.id, buildSearchAction(query));
  };

  return (
    <div className="shiva-pop__widget shiva-pop__widget--search">
      <div className="shiva-pop__search-compass" aria-hidden="true">
        <span className="shiva-pop__search-needle" />
      </div>
      <div className="shiva-pop__search-bar">
        <input
          className="shiva-pop__search-input"
          type="text"
          value={query}
          placeholder="Search..."
          aria-label="Search"
          onChange={(e) => handleQuery(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") submit();
          }}
        />
        <button className="shiva-pop__search-go" type="button" onClick={submit} aria-label="Search">
          <Search aria-hidden="true" />
        </button>
      </div>
      {results.length > 0 ? (
        <ul className="shiva-pop__search-results">
          {results.map((r, i) => (
            <li key={`${r.url || r.title}-${i}`} className="shiva-pop__search-result">
              {r.url !== "" ? (
                <a className="shiva-pop__search-link" href={r.url} target="_blank" rel="noreferrer">
                  {r.title}
                </a>
              ) : (
                <span className="shiva-pop__search-title">{r.title}</span>
              )}
              {r.snippet !== "" ? <p className="shiva-pop__search-snippet">{r.snippet}</p> : null}
            </li>
          ))}
        </ul>
      ) : (
        <div className="shiva-pop__search-empty">No results yet — type a query and hit Search</div>
      )}
    </div>
  );
}

import React, { useState, useEffect } from 'react';
import { TextField, List, ListItem, ListItemButton, ListItemText, Paper } from '@mui/material';

interface Props {
  value: string;
  onSelect: (address: string, lat: number, lng: number) => void;
}

const AdresseAutoComplete = ({ value, onSelect }: Props) => {
  const [query, setQuery] = useState(value);
  const [results, setResults] = useState<any[]>([]);
  const [showDropdown, setShowDropdown] = useState(false);

  useEffect(() => {
    if (query.length < 3) return;

    const timeout = setTimeout(async () => {
      const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(query)}&format=json&addressdetails=1&limit=5&countrycodes=fr`);
      const data = await res.json();
      setResults(data);
      setShowDropdown(true);
    }, 300);

    return () => clearTimeout(timeout);
  }, [query]);

  const handleSelect = (result: any) => {
    onSelect(result.display_name, parseFloat(result.lat), parseFloat(result.lon));
    setQuery(result.display_name);
    setShowDropdown(false);
  };

  return (
    <div style={{ position: 'relative' }}>
      <TextField
        fullWidth
        label="Adresse"
        value={query}
        onChange={(e) => setQuery(e.target.value)}
        onFocus={() => setShowDropdown(results.length > 0)}
      />
      {showDropdown && results.length > 0 && (
        <Paper style={{ position: 'absolute', zIndex: 10, width: '80%', maxHeight: 200, overflowY: 'auto' }}>
          <List>
            {results.map((res, idx) => (
              <ListItem disablePadding key={idx}>
                <ListItemButton onClick={() => handleSelect(res)}>
                  <ListItemText primary={res.display_name} />
                </ListItemButton>
              </ListItem>
            ))}
          </List>
        </Paper>
      )}
    </div>
  );
};

export default AdresseAutoComplete;

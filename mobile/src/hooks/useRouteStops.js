import { useState } from 'react';

const newStop = (dayNumber) => ({
  _key: `new-${Date.now()}`, name: '', description: '', category: 'other', dayNumber, lat: 0, lon: 0, personalNote: '',
});

// The stops of a route and the one open to be changed. A new one joins them only when it is saved.
export const useRouteStops = () => {
  const [stops, setStops] = useState([]);
  const [openStop, setOpenStop] = useState(null);

  const closeStop = () => setOpenStop(null);

  const addStop = () => setOpenStop(newStop(Math.max(1, ...stops.map(({ dayNumber }) => dayNumber))));

  const saveStop = (changed) => {
    setStops((current) => (current.some(({ _key }) => _key === changed._key)
      ? current.map((stop) => (stop._key === changed._key ? changed : stop))
      : [...current, changed]));
    closeStop();
  };

  const removeStop = (key) => {
    setStops((current) => current.filter(({ _key }) => _key !== key));
    closeStop();
  };

  return { stops, setStops, openStop, setOpenStop, closeStop, addStop, saveStop, removeStop };
};

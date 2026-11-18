import { useEffect, useMemo, useState } from "react";
import { collection, doc, onSnapshot, query, where } from "firebase/firestore";
import { db } from "@/firebase";

export function useLiveList(name, supplierId = null, month = null) {
  const key = `${name}/${supplierId || "*"}/${month || "*"}`;
  const ref = useMemo(() => {
    const constraints = [];
    if (supplierId) constraints.push(where("supplierId", "==", supplierId));
    if (month) constraints.push(where("month", "==", month));
    return constraints.length
      ? query(collection(db, name), ...constraints)
      : collection(db, name);
  }, [name, supplierId, month]);
  const [state, setState] = useState({ key: null, rows: [], error: null });
  useEffect(
    () =>
      onSnapshot(
        ref,
        (snapshot) =>
          setState({
            key,
            rows: snapshot.docs.map((d) => ({ ...d.data(), id: d.id })),
            error: null,
          }),
        (error) => setState({ key, rows: [], error }),
      ),
    [ref, key],
  );
  return state.key === key
    ? { ...state, loading: false }
    : { rows: [], error: null, loading: true };
}
export function useLiveDoc(name, id) {
  const key = `${name}/${id}`;
  const ref = useMemo(() => doc(db, name, id), [name, id]);
  const [state, setState] = useState({ key: null, data: null, error: null });
  useEffect(
    () =>
      onSnapshot(
        ref,
        (snapshot) =>
          setState({
            key,
            data: snapshot.exists()
              ? { ...snapshot.data(), id: snapshot.id }
              : null,
            error: null,
          }),
        (error) => setState({ key, data: null, error }),
      ),
    [ref, key],
  );
  return state.key === key
    ? { ...state, loading: false }
    : { data: null, error: null, loading: true };
}

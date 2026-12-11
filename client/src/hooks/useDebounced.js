import { useEffect } from "react";

const useDebouncedEffect = (effect, deps, delay) => {
    useEffect(() => {
        const handler = setTimeout(() => effect(), delay);

        return () => clearTimeout(handler);
    }, [...deps, delay]); // eslint-disable-line react-hooks/exhaustive-deps -- the caller names what the effect depends on
};

export default useDebouncedEffect;

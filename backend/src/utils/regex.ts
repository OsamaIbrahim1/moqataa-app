// Any normal address. The old pattern only accepted gmail/yahoo and no dots in the name.
export const emailRegex = new RegExp(
    /^[^\s@]+@[^\s@]+\.[^\s@]+$/
)

export const phoneRegex = new RegExp(
    /^01[0125][0-9]{8}$/
)

export const passwordRegex = new RegExp(
    /^(?=.*\d)(?=.*[a-z])(?=.*[A-Z])(?=.*[!@#$%^&*])(?=.*[a-zA-Z]).{8,}$/
);


export const englishNameRegex = new RegExp(
    /^(?=.{10,})[a-zA-Z'’\-]* (?:[a-zA-Z'’\-]* )*[a-zA-Z'’\-]*$/
);
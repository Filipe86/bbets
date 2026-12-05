import {setGlobalOptions} from "firebase-functions";

setGlobalOptions({maxInstances: 10});

export {bbetsAuthApi} from "./controllers";

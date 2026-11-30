import { greet } from './greet.ts'

function main() {
    console.log(greet(`하네스`));
    console.log(`Node ${process.version}`);
}

main();
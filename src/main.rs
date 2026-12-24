fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    match framotion::commands::run(&a.iter().map(String::as_str).collect::<Vec<_>>()) {
        Ok(text) if text.is_empty() => {}
        Ok(text) => println!("{text}"),
        Err(e) => {
            // A failed check as JSON is still the answer that was asked for.
            if e.starts_with('{') { println!("{e}") } else { eprintln!("{e}") }
            std::process::exit(1);
        }
    }
}

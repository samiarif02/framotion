fn main() {
    let a: Vec<String> = std::env::args().skip(1).collect();
    match framotion::commands::run(&a.iter().map(String::as_str).collect::<Vec<_>>()) {
        Ok(text) if text.is_empty() => {}
        Ok(text) => println!("{text}"),
        Err(e) => {
            eprintln!("{e}");
            std::process::exit(1);
        }
    }
}

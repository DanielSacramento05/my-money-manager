from flask import Flask
from flask_cors import CORS
from config import Config
from models import db

from blueprints import subscriptions, credits, savings, transactions, bills, income, category_rules, categories


def create_app():
    app = Flask(__name__)
    app.config.from_object(Config)

    CORS(app, resources={r"/api/*": {"origins": "*"}})
    db.init_app(app)

    app.register_blueprint(subscriptions.bp)
    app.register_blueprint(credits.bp)
    app.register_blueprint(savings.bp)
    app.register_blueprint(transactions.bp)
    app.register_blueprint(bills.bp)
    app.register_blueprint(income.bp)
    app.register_blueprint(category_rules.bp)
    app.register_blueprint(categories.bp)

    with app.app_context():
        db.create_all()

    return app


if __name__ == "__main__":
    app = create_app()
    app.run(host="0.0.0.0", debug=True, port=5000)

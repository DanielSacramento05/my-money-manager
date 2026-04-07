from flask import Blueprint, request, jsonify
from models import db, Subscription

bp = Blueprint("subscriptions", __name__, url_prefix="/api/subscriptions")


@bp.route("", methods=["GET"])
def list_all():
    items = Subscription.query.all()
    return jsonify([i.to_dict() for i in items])


@bp.route("", methods=["POST"])
def create():
    data = request.get_json()
    item = Subscription(
        name=data["name"],
        amount=data["amount"],
        frequency=data["frequency"],
        category=data["category"],
        next_payment=data["nextPayment"],
        active=data.get("active", True),
    )
    db.session.add(item)
    db.session.commit()
    return jsonify(item.to_dict()), 201


@bp.route("/<item_id>", methods=["DELETE"])
def delete(item_id):
    item = Subscription.query.get_or_404(item_id)
    db.session.delete(item)
    db.session.commit()
    return "", 204


@bp.route("/<item_id>/toggle", methods=["PATCH"])
def toggle(item_id):
    item = Subscription.query.get_or_404(item_id)
    item.active = not item.active
    db.session.commit()
    return jsonify(item.to_dict())
